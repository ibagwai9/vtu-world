/**
 * AdminProvidersContent
 *
 * Full provider management UI:
 *  - List providers with their configured API endpoint actions
 *  - Create new provider (name, adapterKey, baseUrl, authType, apiKey)
 *  - Edit provider credentials / toggle active / sandbox mode
 *  - Delete provider (blocked if transactions exist)
 *  - Configure endpoint actions per provider (data_purchase, airtime_purchase, etc.)
 *  - Service routing: assign which provider handles each service+network combo
 *
 * xs (360px): single-column cards
 * lg (768px+): 2-col grid for provider cards; routing table
 */

'use client';

import * as React from 'react';
import {
  Zap, Plus, Trash2, Settings, ChevronDown, ChevronRight,
  Globe, Key, AlertTriangle, CheckCircle2,
} from 'lucide-react';

import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type {
  ProviderDto, CreateProviderDto, UpdateProviderDto,
  ProviderActionDto, UpsertProviderActionDto,
  ServiceConfigDto, SetServiceConfigDto,
  AuthType, AdapterKey, ProviderActionType,
} from '@vtu/shared-types';
import { ALL_ACTION_TYPES, ACTION_TYPE_LABELS } from '@vtu/shared-types';

// ── Constants ─────────────────────────────────────────────────────────────────

const ADAPTER_KEYS: AdapterKey[] = ['vtpass', 'baxi', 'adex_dataplug', 'mysubwallet'];
const AUTH_TYPES: AuthType[] = ['BEARER', 'TOKEN', 'HEADER', 'QUERY'];

const SERVICE_TYPES = ['AIRTIME', 'DATA', 'CABLE', 'ELECTRICITY', 'EDUCATION'] as const;
const NETWORKS = ['mtn', 'glo', 'airtel', '9mobile', 'dstv', 'gotv', 'startimes', 'ekedc', 'ikeja-electric', 'abuja-electric'] as const;

// ── Data hooks ────────────────────────────────────────────────────────────────

function useProviders() {
  return useQuery<ProviderDto[], Error>({
    queryKey: ['admin', 'providers'],
    queryFn: async () => {
      const res = await apiClient.get<ProviderDto[]>('/admin/providers');
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load providers');
      return res.data;
    },
    staleTime: 60_000,
  });
}

function useServiceConfigs() {
  return useQuery<ServiceConfigDto[], Error>({
    queryKey: ['admin', 'service-configs'],
    queryFn: async () => {
      const res = await apiClient.get<ServiceConfigDto[]>('/admin/service-configs');
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load routing');
      return res.data;
    },
    staleTime: 60_000,
  });
}

function useCreateProvider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProviderDto) =>
      apiClient.post<ProviderDto>('/admin/providers', data),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin', 'providers'] }); },
  });
}

function useUpdateProvider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProviderDto }) =>
      apiClient.patch<ProviderDto>(`/admin/providers/${id}`, data),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin', 'providers'] }); },
  });
}

function useDeleteProvider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.del(`/admin/providers/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'providers'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'service-configs'] });
    },
  });
}

function useUpsertAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ providerId, data }: { providerId: string; data: UpsertProviderActionDto }) =>
      apiClient.patch<ProviderActionDto>(`/admin/providers/${providerId}/actions`, data),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin', 'providers'] }); },
  });
}

function useDeleteAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ providerId, actionId }: { providerId: string; actionId: string }) =>
      apiClient.del(`/admin/providers/${providerId}/actions/${actionId}`),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin', 'providers'] }); },
  });
}

function useSetServiceConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: SetServiceConfigDto) =>
      apiClient.patch<ServiceConfigDto>('/admin/service-configs', data),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin', 'service-configs'] }); },
  });
}

// ── Toggle switch atom ────────────────────────────────────────────────────────

function Toggle({
  checked, onChange, label, disabled,
}: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label}
      disabled={disabled} onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2',
        'focus-visible:outline-[var(--color-primary)]',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        checked ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border)]',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-block h-4 w-4 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-6' : 'translate-x-1',
        )}
      />
    </button>
  );
}

// ── Select atom ───────────────────────────────────────────────────────────────

function Select({
  label, value, onChange, options, placeholder, disabled,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  disabled?: boolean;
}) {
  const id = React.useId();
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={id} className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]">
          {label}
        </label>
      )}
      <select
        id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}
        className={cn(
          'w-full h-11 bg-[var(--color-surface)] text-[var(--color-text)]',
          'border border-[var(--color-border)] rounded-[var(--radius-input)]',
          'text-[var(--font-size-base)] px-3',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          !value && 'text-[var(--color-muted)]',
        )}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

// ── Create / Edit Provider Dialog ─────────────────────────────────────────────

interface ProviderFormState {
  name: string;
  adapterKey: string;
  baseUrl: string;
  authType: string;
  authHeaderName: string;
  apiKey: string;
  sandboxMode: boolean;
}

const EMPTY_FORM: ProviderFormState = {
  name: '', adapterKey: 'adex_dataplug', baseUrl: '', authType: 'TOKEN',
  authHeaderName: 'Authorization', apiKey: '', sandboxMode: false,
};

function ProviderFormDialog({
  open, onClose, existing,
}: {
  open: boolean;
  onClose: () => void;
  existing?: ProviderDto | null;
}) {
  const { toast } = useToast();
  const create = useCreateProvider();
  const update = useUpdateProvider();
  const isPending = create.isPending || update.isPending;

  const [form, setForm] = React.useState<ProviderFormState>(
    existing
      ? {
          name: existing.name,
          adapterKey: existing.adapterKey,
          baseUrl: existing.baseUrl,
          authType: existing.authType,
          authHeaderName: existing.authHeaderName ?? 'Authorization',
          apiKey: '',
          sandboxMode: existing.sandboxMode,
        }
      : EMPTY_FORM,
  );

  // Sync when switching between create / edit
  React.useEffect(() => {
    if (open) {
      setForm(
        existing
          ? {
              name: existing.name, adapterKey: existing.adapterKey,
              baseUrl: existing.baseUrl, authType: existing.authType,
              authHeaderName: existing.authHeaderName ?? 'Authorization',
              apiKey: '', sandboxMode: existing.sandboxMode,
            }
          : EMPTY_FORM,
      );
    }
  }, [open, existing]);

  function set<K extends keyof ProviderFormState>(key: K, val: ProviderFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.baseUrl.trim()) return;

    try {
      if (existing) {
        const res = await update.mutateAsync({
          id: existing.id,
          data: {
            name: form.name,
            baseUrl: form.baseUrl,
            authType: form.authType as AuthType,
            authHeaderName: form.authHeaderName || undefined,
            ...(form.apiKey ? { apiKey: form.apiKey } : {}),
            sandboxMode: form.sandboxMode,
          },
        });
        if (res.error) throw new Error(res.error.message);
        toast({ title: 'Provider updated', variant: 'success' });
      } else {
        const res = await create.mutateAsync({
          name: form.name,
          adapterKey: form.adapterKey as AdapterKey,
          baseUrl: form.baseUrl,
          authType: form.authType as AuthType,
          authHeaderName: form.authHeaderName || undefined,
          apiKey: form.apiKey || undefined,
          sandboxMode: form.sandboxMode,
        });
        if (res.error) throw new Error(res.error.message);
        toast({ title: 'Provider created', variant: 'success' });
      }
      onClose();
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{existing ? 'Edit Provider' : 'Add Provider'}</DialogTitle>
          <DialogDescription>
            {existing ? 'Update credentials or settings.' : 'Register a new VTU API provider.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => { void handleSubmit(e); }} className="flex flex-col gap-4 mt-2">
          <Input
            label="Display name *"
            placeholder="e.g. AdexDataPlug"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            required
          />

          {!existing && (
            <Select
              label="Adapter key *"
              value={form.adapterKey}
              onChange={(v) => set('adapterKey', v)}
              options={ADAPTER_KEYS.map((k) => ({ value: k, label: k }))}
            />
          )}

          <Input
            label="Base URL *"
            placeholder="https://adexdataplug.com.ng/api"
            value={form.baseUrl}
            onChange={(e) => set('baseUrl', e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Auth type"
              value={form.authType}
              onChange={(v) => set('authType', v)}
              options={AUTH_TYPES.map((t) => ({ value: t, label: t }))}
            />
            <Input
              label="Auth header name"
              placeholder="Authorization"
              value={form.authHeaderName}
              onChange={(e) => set('authHeaderName', e.target.value)}
            />
          </div>

          <Input
            label={existing ? 'New API key (leave blank to keep current)' : 'API key'}
            type="password"
            placeholder="••••••••••••"
            value={form.apiKey}
            onChange={(e) => set('apiKey', e.target.value)}
            helperText="Stored encrypted at rest"
          />

          <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
            <span className="text-[var(--font-size-sm)] text-[var(--color-text-sub)]">Sandbox mode</span>
            <Toggle
              checked={form.sandboxMode}
              onChange={(v) => set('sandboxMode', v)}
              label="Toggle sandbox mode"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" loading={isPending}>
              {existing ? 'Save changes' : 'Create provider'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Action Editor Dialog ──────────────────────────────────────────────────────

interface ActionFormState {
  actionType: string;
  method: string;
  pathTemplate: string;
  responseSuccessPath: string;
  responseSuccessValue: string;
  responseReferencePath: string;
  responseMessagePath: string;
  requestBodyTemplate: string; // JSON string
}

const EMPTY_ACTION: ActionFormState = {
  actionType: 'data_purchase', method: 'POST', pathTemplate: '',
  responseSuccessPath: 'status', responseSuccessValue: 'success',
  responseReferencePath: 'request-id', responseMessagePath: 'message',
  requestBodyTemplate: '',
};

function ActionEditorDialog({
  open, onClose, providerId, existing,
}: {
  open: boolean;
  onClose: () => void;
  providerId: string;
  existing?: ProviderActionDto | null;
}) {
  const { toast } = useToast();
  const upsert = useUpsertAction();

  const [form, setForm] = React.useState<ActionFormState>(
    existing
      ? {
          actionType: existing.actionType,
          method: existing.method,
          pathTemplate: existing.pathTemplate,
          responseSuccessPath: existing.responseSuccessPath ?? '',
          responseSuccessValue: existing.responseSuccessValue ?? '',
          responseReferencePath: existing.responseReferencePath ?? '',
          responseMessagePath: existing.responseMessagePath ?? '',
          requestBodyTemplate: existing.requestBodyTemplate
            ? JSON.stringify(existing.requestBodyTemplate, null, 2)
            : '',
        }
      : EMPTY_ACTION,
  );

  React.useEffect(() => {
    if (open) {
      setForm(
        existing
          ? {
              actionType: existing.actionType, method: existing.method,
              pathTemplate: existing.pathTemplate,
              responseSuccessPath: existing.responseSuccessPath ?? '',
              responseSuccessValue: existing.responseSuccessValue ?? '',
              responseReferencePath: existing.responseReferencePath ?? '',
              responseMessagePath: existing.responseMessagePath ?? '',
              requestBodyTemplate: existing.requestBodyTemplate
                ? JSON.stringify(existing.requestBodyTemplate, null, 2)
                : '',
            }
          : EMPTY_ACTION,
      );
    }
  }, [open, existing]);

  function set<K extends keyof ActionFormState>(k: K, v: ActionFormState[K]) {
    setForm((p) => ({ ...p, [k]: v }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.pathTemplate.trim()) return;

    let parsedBody: Record<string, unknown> | null = null;
    if (form.requestBodyTemplate.trim()) {
      try {
        parsedBody = JSON.parse(form.requestBodyTemplate) as Record<string, unknown>;
      } catch {
        toast({ title: 'Invalid JSON', description: 'Request body template must be valid JSON', variant: 'danger' });
        return;
      }
    }

    try {
      const res = await upsert.mutateAsync({
        providerId,
        data: {
          actionType: form.actionType as ProviderActionType,
          method: form.method as 'GET' | 'POST',
          pathTemplate: form.pathTemplate,
          responseSuccessPath: form.responseSuccessPath || null,
          responseSuccessValue: form.responseSuccessValue || null,
          responseReferencePath: form.responseReferencePath || null,
          responseMessagePath: form.responseMessagePath || null,
          requestBodyTemplate: parsedBody,
        },
      });
      if (res.error) throw new Error(res.error.message);
      toast({ title: 'Endpoint saved', variant: 'success' });
      onClose();
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{existing ? 'Edit Endpoint' : 'Add Endpoint'}</DialogTitle>
          <DialogDescription>
            Configure an API endpoint this provider exposes for a specific action.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => { void handleSubmit(e); }} className="flex flex-col gap-4 mt-2">
          <Select
            label="Action type *"
            value={form.actionType}
            onChange={(v) => set('actionType', v)}
            options={ALL_ACTION_TYPES.map((t) => ({ value: t, label: ACTION_TYPE_LABELS[t] }))}
            disabled={!!existing}
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="HTTP method *"
              value={form.method}
              onChange={(v) => set('method', v)}
              options={[{ value: 'GET', label: 'GET' }, { value: 'POST', label: 'POST' }]}
            />
            <Input
              label="Path template *"
              placeholder="/data/"
              value={form.pathTemplate}
              onChange={(e) => set('pathTemplate', e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Success path"
              placeholder="status"
              value={form.responseSuccessPath}
              onChange={(e) => set('responseSuccessPath', e.target.value)}
              helperText="Dot-path in response"
            />
            <Input
              label="Success value"
              placeholder="success"
              value={form.responseSuccessValue}
              onChange={(e) => set('responseSuccessValue', e.target.value)}
              helperText="Expected value"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Reference path"
              placeholder="request-id"
              value={form.responseReferencePath}
              onChange={(e) => set('responseReferencePath', e.target.value)}
              helperText="Provider txn reference"
            />
            <Input
              label="Message path"
              placeholder="message"
              value={form.responseMessagePath}
              onChange={(e) => set('responseMessagePath', e.target.value)}
              helperText="Human message field"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]">
              Request body template (JSON)
            </label>
            <textarea
              rows={5}
              value={form.requestBodyTemplate}
              onChange={(e) => set('requestBodyTemplate', e.target.value)}
              placeholder={'{\n  "network": "{{network}}",\n  "phone": "{{recipient}}"\n}'}
              className={cn(
                'w-full bg-[var(--color-surface)] text-[var(--color-text)]',
                'border border-[var(--color-border)] rounded-[var(--radius-input)]',
                'text-[var(--font-size-sm)] font-mono p-3',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]',
                'resize-y',
              )}
            />
            <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
              Use {'{{placeholder}}'} for runtime substitution. Leave empty for GET requests.
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" loading={upsert.isPending}>
              Save endpoint
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Delete confirm dialog ─────────────────────────────────────────────────────

function DeleteProviderDialog({
  open, onClose, provider,
}: { open: boolean; onClose: () => void; provider: ProviderDto | null }) {
  const { toast } = useToast();
  const del = useDeleteProvider();

  async function handleDelete() {
    if (!provider) return;
    try {
      const res = await del.mutateAsync(provider.id);
      if (res.error) throw new Error(res.error.message);
      toast({ title: `${provider.name} deleted`, variant: 'success' });
      onClose();
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete provider</DialogTitle>
          <DialogDescription>
            This removes <strong>{provider?.name}</strong> permanently. Blocked if it has
            existing transactions — deactivate it instead.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-3 pt-4">
          <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button variant="danger" className="flex-1" loading={del.isPending} onClick={() => { void handleDelete(); }}>
            Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Provider actions list (inside a card, collapsible) ────────────────────────

function ProviderActionsList({
  provider, onAddAction,
}: { provider: ProviderDto; onAddAction: (p: ProviderDto) => void }) {
  const { toast } = useToast();
  const delAction = useDeleteAction();
  const [editingAction, setEditingAction] = React.useState<ProviderActionDto | null>(null);
  const [actionDialogOpen, setActionDialogOpen] = React.useState(false);

  async function handleDeleteAction(action: ProviderActionDto) {
    try {
      const res = await delAction.mutateAsync({ providerId: provider.id, actionId: action.id });
      if (res.error) throw new Error(res.error.message);
      toast({ title: 'Endpoint removed', variant: 'success' });
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        {provider.actions.length === 0 ? (
          <p className="text-[var(--font-size-xs)] text-[var(--color-muted)] py-2">
            No endpoints configured. Add endpoints for each service this provider supports.
          </p>
        ) : (
          provider.actions.map((action) => (
            <div
              key={action.id}
              className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2"
            >
              <div className="flex flex-col gap-0.5">
                <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                  {ACTION_TYPE_LABELS[action.actionType]}
                </span>
                <span className="font-mono text-[var(--font-size-xs)] text-[var(--color-muted)]">
                  {action.method} {action.pathTemplate}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost" size="icon"
                  aria-label={`Edit ${action.actionType} endpoint`}
                  onClick={() => { setEditingAction(action); setActionDialogOpen(true); }}
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost" size="icon"
                  aria-label={`Delete ${action.actionType} endpoint`}
                  onClick={() => { void handleDeleteAction(action); }}
                  disabled={delAction.isPending}
                >
                  <Trash2 className="h-4 w-4 text-[var(--color-danger)]" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ))
        )}

        <Button
          variant="outline" size="sm"
          onClick={() => { setEditingAction(null); setActionDialogOpen(true); }}
          className="self-start mt-1"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add endpoint
        </Button>
      </div>

      <ActionEditorDialog
        open={actionDialogOpen}
        onClose={() => { setActionDialogOpen(false); setEditingAction(null); }}
        providerId={provider.id}
        existing={editingAction}
      />
    </>
  );
}

// ── Single provider card ──────────────────────────────────────────────────────

function ProviderCard({
  provider,
  onEdit,
  onDelete,
}: {
  provider: ProviderDto;
  onEdit: (p: ProviderDto) => void;
  onDelete: (p: ProviderDto) => void;
}) {
  const { toast } = useToast();
  const update = useUpdateProvider();
  const [expanded, setExpanded] = React.useState(false);

  async function handleToggleActive(isActive: boolean) {
    try {
      const res = await update.mutateAsync({ id: provider.id, data: { isActive } });
      if (res.error) throw new Error(res.error.message);
      toast({
        title: `${provider.name} ${isActive ? 'activated' : 'deactivated'}`,
        variant: isActive ? 'success' : 'warning',
      });
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  return (
    <Card variant="elevated">
      <CardContent className="flex flex-col gap-0 pt-5">
        {/* Header row */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-primary)_12%,transparent)]">
              <Zap className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            </div>
            <div>
              <p className="font-semibold text-[var(--color-text)]">{provider.name}</p>
              <p className="font-mono text-[var(--font-size-xs)] text-[var(--color-muted)]">
                {provider.adapterKey}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {provider.sandboxMode && <Badge variant="warning">Sandbox</Badge>}
            {provider.isActive
              ? <Badge variant="success">Active</Badge>
              : <Badge variant="muted">Inactive</Badge>
            }
            <Button variant="ghost" size="icon" aria-label={`Edit ${provider.name}`} onClick={() => onEdit(provider)}>
              <Settings className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Delete ${provider.name}`} onClick={() => onDelete(provider)}>
              <Trash2 className="h-4 w-4 text-[var(--color-danger)]" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Base URL */}
        <div className="mt-2 flex items-center gap-1.5 text-[var(--font-size-xs)] text-[var(--color-muted)]">
          <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate font-mono">{provider.baseUrl}</span>
        </div>

        {/* Active toggle */}
        <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border)] pt-3">
          <span className="text-[var(--font-size-sm)] text-[var(--color-text-sub)]">Enable provider</span>
          <Toggle
            checked={provider.isActive}
            onChange={(v) => { void handleToggleActive(v); }}
            label={`Toggle ${provider.name}`}
            disabled={update.isPending}
          />
        </div>

        {/* Endpoint actions expander */}
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className={cn(
            'mt-3 flex w-full items-center justify-between border-t border-[var(--color-border)] pt-3',
            'text-[var(--font-size-sm)] font-medium text-[var(--color-text)]',
            'hover:text-[var(--color-primary)] transition-colors',
          )}
          aria-expanded={expanded}
        >
          <span className="flex items-center gap-1.5">
            <Key className="h-3.5 w-3.5" aria-hidden="true" />
            API Endpoints
            <Badge variant="muted">{provider.actions.length}</Badge>
          </span>
          {expanded
            ? <ChevronDown className="h-4 w-4" aria-hidden="true" />
            : <ChevronRight className="h-4 w-4" aria-hidden="true" />
          }
        </button>

        {expanded && (
          <div className="mt-3">
            <ProviderActionsList provider={provider} onAddAction={() => { /* handled inside */ }} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Service Routing Section ───────────────────────────────────────────────────

const SERVICE_NETWORK_MATRIX: Array<{ serviceType: string; network: string | null; label: string }> = [
  // Airtime
  { serviceType: 'AIRTIME', network: 'mtn',     label: 'Airtime — MTN' },
  { serviceType: 'AIRTIME', network: 'glo',     label: 'Airtime — GLO' },
  { serviceType: 'AIRTIME', network: 'airtel',  label: 'Airtime — Airtel' },
  { serviceType: 'AIRTIME', network: '9mobile', label: 'Airtime — 9Mobile' },
  // Data (SME / Gifting / Corporate Gifting all route by network at this level)
  { serviceType: 'DATA', network: 'mtn',     label: 'Data — MTN' },
  { serviceType: 'DATA', network: 'glo',     label: 'Data — GLO' },
  { serviceType: 'DATA', network: 'airtel',  label: 'Data — Airtel' },
  { serviceType: 'DATA', network: '9mobile', label: 'Data — 9Mobile' },
  // Cable
  { serviceType: 'CABLE', network: 'dstv',      label: 'Cable — DSTV' },
  { serviceType: 'CABLE', network: 'gotv',      label: 'Cable — GOtv' },
  { serviceType: 'CABLE', network: 'startimes', label: 'Cable — StarTimes' },
  // Electricity (disco IDs are stored in Product/plan metadata)
  { serviceType: 'ELECTRICITY', network: 'ekedc',           label: 'Electricity — EKEDC (Eko)' },
  { serviceType: 'ELECTRICITY', network: 'ikedc',           label: 'Electricity — IKEDC (Ikeja)' },
  { serviceType: 'ELECTRICITY', network: 'phed',            label: 'Electricity — PHED (Port Harcourt)' },
  { serviceType: 'ELECTRICITY', network: 'jed',             label: 'Electricity — JED (Jos)' },
  { serviceType: 'ELECTRICITY', network: 'aedc',            label: 'Electricity — AEDC (Abuja)' },
  // Education
  { serviceType: 'EDUCATION', network: 'waec', label: 'Education — WAEC' },
  { serviceType: 'EDUCATION', network: 'neco', label: 'Education — NECO' },
  { serviceType: 'EDUCATION', network: 'jamb', label: 'Education — JAMB' },
];

function ServiceRoutingRow({
  entry,
  providers,
  configs,
}: {
  entry: { serviceType: string; network: string | null; label: string };
  providers: ProviderDto[];
  configs: ServiceConfigDto[];
}) {
  const { toast } = useToast();
  const setConfig = useSetServiceConfig();

  const current = configs.find(
    (c) =>
      c.serviceType === entry.serviceType &&
      (c.network ?? null) === (entry.network ?? null),
  );

  const currentProviderId = current?.activeProvider?.id ?? '';

  async function handleChange(providerId: string) {
    try {
      const res = await setConfig.mutateAsync({
        serviceType: entry.serviceType as ServiceConfigDto['serviceType'],
        network: entry.network ?? null,
        providerId: providerId || null,
      });
      if (res.error) throw new Error(res.error.message);
      toast({ title: `${entry.label} routing updated`, variant: 'success' });
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-3 border-b border-[var(--color-border)] last:border-0">
      <div className="flex items-center gap-2 min-w-0">
        {current?.isActive
          ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
          : <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--color-muted)]" aria-hidden="true" />
        }
        <span className="text-[var(--font-size-sm)] text-[var(--color-text)] truncate">
          {entry.label}
        </span>
      </div>

      <select
        value={currentProviderId}
        onChange={(e) => { void handleChange(e.target.value); }}
        disabled={setConfig.isPending}
        aria-label={`Provider for ${entry.label}`}
        className={cn(
          'h-9 rounded-[var(--radius-input)] border border-[var(--color-border)]',
          'bg-[var(--color-surface)] text-[var(--font-size-sm)] text-[var(--color-text)]',
          'px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]',
          'disabled:opacity-50 sm:w-52 w-full',
        )}
      >
        <option value="">— None —</option>
        {providers
          .filter((p) => p.isActive)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} {p.sandboxMode ? '(sandbox)' : ''}
            </option>
          ))}
      </select>
    </div>
  );
}

function ServiceRoutingSection({
  providers,
  configs,
}: {
  providers: ProviderDto[];
  configs: ServiceConfigDto[];
}) {
  const serviceGroups: Record<string, typeof SERVICE_NETWORK_MATRIX> = {};
  for (const entry of SERVICE_NETWORK_MATRIX) {
    if (!serviceGroups[entry.serviceType]) serviceGroups[entry.serviceType] = [];
    serviceGroups[entry.serviceType].push(entry);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-base font-bold text-[var(--color-text)]">
          Service Routing
        </h2>
        <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Assign which provider handles each service + network combination. Only active providers are shown.
        </p>
      </div>

      {Object.entries(serviceGroups).map(([serviceType, entries]) => (
        <Card key={serviceType} variant="elevated">
          <CardContent className="pt-4">
            <h3 className="mb-1 text-[var(--font-size-sm)] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
              {serviceType}
            </h3>
            {entries.map((entry) => (
              <ServiceRoutingRow
                key={`${entry.serviceType}:${entry.network ?? 'all'}`}
                entry={entry}
                providers={providers}
                configs={configs}
              />
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ── Main exported component ───────────────────────────────────────────────────

export function AdminProvidersContent() {
  const { data: providers, isLoading: loadingProviders, isError: errorProviders } = useProviders();
  const { data: configs, isLoading: loadingConfigs } = useServiceConfigs();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingProvider, setEditingProvider] = React.useState<ProviderDto | null>(null);
  const [deletingProvider, setDeletingProvider] = React.useState<ProviderDto | null>(null);

  const isLoading = loadingProviders || loadingConfigs;

  return (
    <div className="flex flex-col gap-8">
      {/* ── Providers section ── */}
      <section aria-labelledby="providers-heading">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2
              id="providers-heading"
              className="font-display text-base font-bold text-[var(--color-text)]"
            >
              VTU Providers
            </h2>
            <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
              Each provider stores its own API endpoints per service action.
            </p>
          </div>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add provider
          </Button>
        </div>

        {isLoading && (
          <div className="flex justify-center py-10">
            <Spinner size="md" className="text-[var(--color-primary)]" />
          </div>
        )}

        {errorProviders && !isLoading && (
          <p className="py-8 text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
            Failed to load providers
          </p>
        )}

        {!isLoading && !errorProviders && (!providers || providers.length === 0) && (
          <p className="py-8 text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
            No providers configured. Add one to get started.
          </p>
        )}

        {providers && providers.length > 0 && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {providers.map((p) => (
              <ProviderCard
                key={p.id}
                provider={p}
                onEdit={setEditingProvider}
                onDelete={setDeletingProvider}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── Service routing section ── */}
      {!isLoading && providers && configs && (
        <ServiceRoutingSection providers={providers} configs={configs} />
      )}

      {/* ── Dialogs ── */}
      <ProviderFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />

      <ProviderFormDialog
        open={!!editingProvider}
        onClose={() => setEditingProvider(null)}
        existing={editingProvider}
      />

      <DeleteProviderDialog
        open={!!deletingProvider}
        onClose={() => setDeletingProvider(null)}
        provider={deletingProvider}
      />
    </div>
  );
}
