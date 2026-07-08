import { PrismaService } from '../../prisma/prisma.service';
export declare class ThemesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getActiveTheme(): Promise<{
        themeVersionId: string;
        tokens: Record<string, string>;
    }>;
}
//# sourceMappingURL=themes.service.d.ts.map