import { ThemesService } from './themes.service';
export declare class ThemesController {
    private readonly themes;
    constructor(themes: ThemesService);
    /** Public — called by ThemeProvider on boot to inject CSS vars */
    getActiveTheme(): Promise<{
        themeVersionId: string;
        tokens: Record<string, string>;
    }>;
}
//# sourceMappingURL=themes.controller.d.ts.map