import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto, RefreshTokenDto } from './dto/login.dto';
import { OtpRequestDto, OtpVerifyDto } from './dto/otp.dto';
import {
  SetPinDto,
  ChangePinDto,
  VerifyPinDto,
  VerifyPinResetDto,
  ResetPinDto,
} from './dto/pin.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { Public } from '../../common/decorators/public.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { Request } from 'express';
import { brandFromRequest } from '../../common/brand';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly otp: OtpService,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiOperation({ summary: 'Register a new account' })
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.auth.register(
      dto,
      req.headers['x-device-id'] as string | undefined,
      req.headers['x-device-name'] as string | undefined,
      req.ip,
      brandFromRequest(req),
    );
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Login with phone + password' })
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.auth.login(dto, req.ip);
  }

  @Public()
  @Post('otp/request')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request an OTP code' })
  requestOtp(@Body() dto: OtpRequestDto, @Req() req: Request) {
    return this.otp.generateAndSend(dto.phone, dto.purpose, brandFromRequest(req));
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Verify OTP code' })
  verifyOtp(@Body() dto: OtpVerifyDto, @Req() req: Request) {
    return this.auth.verifyOtp(
      dto,
      req.headers['x-device-id'] as string | undefined,
      req.headers['x-device-name'] as string | undefined,
      req.ip,
    );
  }

  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Reset password with the reset token from OTP verification' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token (rotates refresh token)' })
  refreshTokens(@Body() dto: RefreshTokenDto) {
    return this.auth.refreshTokens(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout from current device' })
  logout(
    @CurrentUser() user: { sub: string },
    @Body('deviceId') deviceId: string,
  ) {
    return this.auth.logout(user.sub, deviceId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set transaction PIN' })
  setPin(
    @CurrentUser() user: { sub: string },
    @Body() dto: SetPinDto,
  ) {
    return this.auth.setPin(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pin/change')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change transaction PIN' })
  changePin(
    @CurrentUser() user: { sub: string },
    @Body() dto: ChangePinDto,
  ) {
    return this.auth.changePin(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pin/reset/request')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send a PIN reset OTP to the signed-in user\'s phone' })
  requestPinReset(@CurrentUser() user: { sub: string }, @Req() req: Request) {
    return this.auth.requestPinReset(user.sub, brandFromRequest(req));
  }

  @UseGuards(JwtAuthGuard)
  @Post('pin/reset/verify')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify PIN reset OTP and get a short-lived reset token' })
  verifyPinReset(
    @CurrentUser() user: { sub: string },
    @Body() dto: VerifyPinResetDto,
  ) {
    return this.auth.verifyPinReset(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pin/reset')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set a new PIN using the reset token from OTP verification' })
  resetPin(
    @CurrentUser() user: { sub: string },
    @Body() dto: ResetPinDto,
  ) {
    return this.auth.resetPin(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pin/verify')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify PIN and get short-lived action token' })
  verifyPin(
    @CurrentUser() user: { sub: string },
    @Body() dto: VerifyPinDto,
    @Req() req: Request,
  ) {
    return this.auth.verifyPin(user.sub, dto, req.ip);
  }
}
