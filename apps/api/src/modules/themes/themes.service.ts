import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ThemesService {
  constructor(private readonly prisma: PrismaService) {}

  async getActiveTheme() {
    const activeTheme = await this.prisma.theme.findFirst({
      where: { isActive: true },
      include: {
        versions: {
          where: { isDraft: false },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!activeTheme || activeTheme.versions.length === 0) {
      // Return default tokens if no theme is configured
      return { themeVersionId: 'default', tokens: {} };
    }

    const latestVersion = activeTheme.versions[0]!;
    return {
      themeVersionId: latestVersion.id,
      tokens: latestVersion.tokens as Record<string, string>,
    };
  }
}
