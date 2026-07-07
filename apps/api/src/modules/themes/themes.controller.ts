import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThemesService } from './themes.service';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('themes')
@Controller('themes')
export class ThemesController {
  constructor(private readonly themes: ThemesService) {}

  /** Public — called by ThemeProvider on boot to inject CSS vars */
  @Public()
  @Get('active')
  getActiveTheme() {
    return this.themes.getActiveTheme();
  }
}
