import { BadRequestException, Body, Controller, Get, Param, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { BoletasService } from '../boletas/boletas.service';
import { FirmaService } from './firma.service';
import { FirmarDto } from './dto/firmar.dto';

@ApiTags('firma')
@Controller('firma')
export class FirmaController {
  constructor(
    private readonly service: FirmaService,
    private readonly boletas: BoletasService,
  ) {}

  @Get('firma/:token')
  infoFirma(@Req() req: Request, @Param('token') token: string) {
    return this.service.infoFirma(token, {
      ip: req.ip ?? null,
      userAgent: req.headers['user-agent'] ?? null,
    });
  }

  @Post('firma/:token/casilla')
  casilla(
    @Req() req: Request,
    @Param('token') token: string,
    @Body() dto: { marcada: boolean },
  ) {
    if (typeof dto.marcada !== 'boolean') throw new BadRequestException('Valor de casilla inválido');
    return this.service.registrarCasilla(token, dto.marcada, {
      ip: req.ip ?? null,
      userAgent: req.headers['user-agent'] ?? null,
    });
  }

  @Post('firma/:token')
  firmar(
    @Req() req: Request,
    @Param('token') token: string,
    @Body() dto: FirmarDto,
  ) {
    return this.service.firmar(token, dto.firma, {
      ip: req.ip ?? null,
      userAgent: req.headers['user-agent'] ?? null,
    }, dto.aceptaTerminos);
  }

  @Get('firma/:token/pdf')
  async pdfFirma(@Param('token') token: string, @Res() res: Response) {
    const { buffer, nombre } = await this.service.pdfFirma(token);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${nombre}"`);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(Buffer.from(buffer));
  }

  @Get('firma/:token/representante')
  async representanteFirma(@Param('token') token: string, @Res() res: Response) {
    this.enviarPng(res, await this.service.representantePorEnlaceFirma(token));
  }

  @Get('ver/:token/representante')
  async representanteVer(@Param('token') token: string, @Res() res: Response) {
    this.enviarPng(res, await this.service.representantePorEnlaceVer(token));
  }

  private enviarPng(res: Response, buffer: Buffer) {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(buffer);
  }

  @Get('ver/:token')
  infoVer(@Param('token') token: string) {
    return this.service.infoVer(token);
  }

  @Get('ver/:token/pdf')
  async pdfVer(@Param('token') token: string, @Res() res: Response) {
    const { buffer, nombre } = await this.boletas.obtenerPdfPorToken(token);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${nombre}"`);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(Buffer.from(buffer));
  }
}
