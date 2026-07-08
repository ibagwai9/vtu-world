/**
 * AdminDiscosContent
 *
 * Electricity DISCO management UI.
 * Admins add/edit/deactivate DISCOs here — no schema migration needed.
 *
 * For each DISCO the admin also creates a Product row with:
 *   - serviceType: ELECTRICITY
 *   - discoId: the DISCO's DB id
 *   - externalCode: provider's numeric ID (e.g. AdexDataPlug: IKEDC=1, EKEDC=2)
 *   - meterType: prepaid | postpaid
 *
 * xs (360px): stacked cards
 * lg (768px+): table layout
 */

'use client';

import * as React from 'react';
import { Zap, Plus, Pencil, Trash2, CheckCircle2, XCircle } from 'lucide-react';

import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type { DiscoDto, CreateDiscoDto, UpdateDiscoDto } from '@vtu/shared-types';

// ── Hooks ─────────────────────────────────────────────────────────────────────

function useDiscos(includeInactive = false) {
  return useQuery<DiscoDto[], Error>({
    queryKey: ['admin', 'discos', includeInactive],
    queryFn: async () => {
      const url = includeInactive
        ? '/admin/discos?includeInactive=true'
        : '/admin/discos';
      const res = await apiClient.get<DiscoDto[]>(url);
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load DISCOs');
      return res.data;
    },
    staleTime: 60_000,
  });
}

function useCreateDisco() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateDiscoDto) =>
      apiClient.post<DiscoDto>('/admin/discos', data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'discos'] });
    },
  });
}

function useUpdateDisco() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateDiscoDto }) =>
      apiClient.patch<DiscoDto>(`/admin/discos/${id}`, data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'discos'] });
    },
  });
}

function useDeleteDisco() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.del(`/admin/discos/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'discos'] });
    },
  });
}

// ── Create / Edit dialog ──────────────────────────────────────────────────────

interface DiscoFormState {
  code: string;
  name: string;
  state: string;
}

const EMPTY: DiscoFormState = { code: '', name: '', state: '' };

function DiscoFormDialog({
  open,
  onClose,
  existing,
}: {
  open: boolean;
  onClose: () => void;
  existing?: DiscoDto | null;
}) {
  const { toast } = useToast();
  const create = useCreateDisco();
  const update = useUpdateDisco();
  const isPending = create.isPending || update.isPending;

  const [form, setForm] = React.useState<DiscoFormState>(
    existing ? { code: existing.code, name: existing.name, state: existing.state ?? '' } : EMPTY,
  );

  React.useEffect(() => {
    if (open) {
      setForm(
        existing
          ? { code: existing.code, name: existing.name, state: existing.state ?? '' }
          : EMPTY,
      );
    }
  }, [open, existing]);

  function set<K extends keyof DiscoFormState>(k: K, v: DiscoFormState[K]) {
    setForm((p) => ({ ...p, [k]: v }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;

    try {
      if (existing) {
        const res = await update.mutateAsync({
          id: existing.id,
          data: { name: form.name, state: form.state || null },
        });
        if (res.error) throw new Error(res.error.message);
        toast({ title: `${form.name} updated`, variant: 'success' });
      } else {
        if (!form.code.trim()) return;
        const res = await create.mutateAsync({
          code: form.code.toUpperCase(),
          name: form.name,
          state: form.state || null,
        });
        if (res.error) throw new Error(res.error.message);
        toast({ title: `${form.name} created`, variant: 'success' });
      }
      onClose();
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed',
        variant: 'danger',
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{existing ? 'Edit DISCO' : 'Add DISCO'}</DialogTitle>
          <DialogDescription>
            {existing
              ? 'Update the display name or state.'
              : 'Register a new electricity distribution company. No migration needed.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => { void handleSubmit(e); }} className="flex flex-col gap-4 mt-2">
          <Input
            label="Code *"
            placeholder="IKEDC"
            value={form.code}
            onChange={(e) => set('code', e.target.value)}
            disabled={!!existing}
            helperText={existing ? 'Code cannot be changed after creation' : 'Short unique key, e.g. IKEDC, PHED, EEDC'}
            required={!existing}
          />

          <Input
            label="Display name *"
            placeholder="Ikeja Electric (IKEDC)"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            required
          />

          <Input
            label="State"
            placeholder="Lagos"
            value={form.state}
            onChange={(e) => set('state', e.target.value)}
            helperText="Optional — shown in UI for clarity"
          />

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" loading={isPending}>
              {existing ? 'Save changes' : 'Add DISCO'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Delete confirm dialog ─────────────────────────────────────────────────────

function DeleteDiscoDialog({
  open,
  onClose,
  disco,
}: { open: boolean; onClose: () => void; disco: DiscoDto | null }) {
  const { toast } = useToast();
  const del = useDeleteDisco();

  async function handleDelete() {
    if (!disco) return;
    try {
      const res = await del.mutateAsync(disco.id);
      if (res.error) throw new Error(res.error.message);
      toast({ title: `${disco.name} deleted`, variant: 'success' });
      onClose();
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Cannot delete — it may have products attached. Deactivate instead.',
        variant: 'danger',
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete DISCO</DialogTitle>
          <DialogDescription>
            Permanently removes <strong>{disco?.name}</strong>. Blocked if any products
            reference it — deactivate instead.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-3 pt-4">
          <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            className="flex-1"
            loading={del.isPending}
            onClick={() => { void handleDelete(); }}
          >
            Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── DISCO row ─────────────────────────────────────────────────────────────────

function DiscoRow({
  disco,
  onEdit,
  onDelete,
}: { disco: DiscoDto; onEdit: (d: DiscoDto) => void; onDelete: (d: DiscoDto) => void }) {
  const { toast } = useToast();
  const update = useUpdateDisco();

  async function handleToggle() {
    try {
      const res = await update.mutateAsync({
        id: disco.id,
        data: { isActive: !disco.isActive },
      });
      if (res.error) throw new Error(res.error.message);
      toast({
        title: `${disco.name} ${disco.isActive ? 'deactivated' : 'activated'}`,
        variant: disco.isActive ? 'warning' : 'success',
      });
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  return (
    <div className={cn(
      'flex items-center justify-between gap-3 rounded-[var(--radius-md)]',
      'border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3',
      !disco.isActive && 'opacity-60',
    )}>
      {/* Left: icon + info */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)]">
          <Zap className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-[var(--color-text)] truncate">{disco.name}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="font-mono text-[var(--font-size-xs)] text-[var(--color-muted)]">
              {disco.code}
            </span>
            {disco.state && (
              <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                · {disco.state}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: status badge + actions */}
      <div className="flex items-center gap-2 shrink-0">
        {disco.isActive
          ? <Badge variant="success">Active</Badge>
          : <Badge variant="muted">Inactive</Badge>
        }

        <Button
          variant="ghost" size="icon"
          aria-label={disco.isActive ? `Deactivate ${disco.code}` : `Activate ${disco.code}`}
          disabled={update.isPending}
          onClick={() => { void handleToggle(); }}
          title={disco.isActive ? 'Deactivate' : 'Activate'}
        >
          {disco.isActive
            ? <XCircle className="h-4 w-4 text-[var(--color-muted)]" aria-hidden="true" />
            : <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" aria-hidden="true" />
          }
        </Button>

        <Button
          variant="ghost" size="icon"
          aria-label={`Edit ${disco.name}`}
          onClick={() => onEdit(disco)}
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </Button>

        <Button
          variant="ghost" size="icon"
          aria-label={`Delete ${disco.name}`}
          onClick={() => onDelete(disco)}
        >
          <Trash2 className="h-4 w-4 text-[var(--color-danger)]" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

export function AdminDiscosContent() {
  const [includeInactive, setIncludeInactive] = React.useState(false);
  const { data: discos, isLoading, isError } = useDiscos(includeInactive);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingDisco, setEditingDisco] = React.useState<DiscoDto | null>(null);
  const [deletingDisco, setDeletingDisco] = React.useState<DiscoDto | null>(null);

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
            Electricity Distribution Companies. Add new DISCOs here without any code changes.
            Then create Products with the provider's numeric disco ID in the Products section.
          </p>
        </div>
        <div className="flex items-center gap-3 mt-3 sm:mt-0">
          <label className="flex items-center gap-2 text-[var(--font-size-sm)] text-[var(--color-text-sub)] cursor-pointer">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
              className="rounded border-[var(--color-border)] accent-[var(--color-primary)]"
            />
            Show inactive
          </label>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add DISCO
          </Button>
        </div>
      </div>

      {/* Content */}
      {isLoading && (
        <div className="flex justify-center py-10">
          <Spinner size="md" className="text-[var(--color-primary)]" />
        </div>
      )}

      {isError && !isLoading && (
        <p className="py-8 text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Failed to load DISCOs
        </p>
      )}

      {!isLoading && !isError && (!discos || discos.length === 0) && (
        <Card variant="elevated">
          <CardContent className="flex flex-col items-center gap-3 py-10">
            <Zap className="h-10 w-10 text-[var(--color-muted)]" aria-hidden="true" />
            <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
              No DISCOs configured yet.
            </p>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add first DISCO
            </Button>
          </CardContent>
        </Card>
      )}

      {discos && discos.length > 0 && (
        <div className="flex flex-col gap-2">
          {discos.map((d) => (
            <DiscoRow
              key={d.id}
              disco={d}
              onEdit={setEditingDisco}
              onDelete={setDeletingDisco}
            />
          ))}
        </div>
      )}

      {/* How-to hint */}
      {discos && discos.length > 0 && (
        <Card variant="elevated">
          <CardContent className="pt-4">
            <p className="text-[var(--font-size-xs)] font-semibold text-[var(--color-text-sub)] mb-1">
              How to add a new DISCO from a provider
            </p>
            <ol className="list-decimal ml-4 flex flex-col gap-1 text-[var(--font-size-xs)] text-[var(--color-muted)]">
              <li>Click <strong>Add DISCO</strong> — enter the code (e.g. <code>IBDC</code>), name, and state.</li>
              <li>Go to <strong>Products</strong> → Add product → choose this DISCO.</li>
              <li>Set <strong>External Code</strong> to the number the provider assigns (e.g. AdexDataPlug: IKEDC=1, EKEDC=2, PHED=4).</li>
              <li>Create separate products for <strong>prepaid</strong> and <strong>postpaid</strong> meter types.</li>
            </ol>
          </CardContent>
        </Card>
      )}

      {/* Dialogs */}
      <DiscoFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />
      <DiscoFormDialog
        open={!!editingDisco}
        onClose={() => setEditingDisco(null)}
        existing={editingDisco}
      />
      <DeleteDiscoDialog
        open={!!deletingDisco}
        onClose={() => setDeletingDisco(null)}
        disco={deletingDisco}
      />
    </div>
  );
}
