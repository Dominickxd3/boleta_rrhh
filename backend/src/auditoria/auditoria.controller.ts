import { BadRequestException, Controller, ForbiddenException, Get, Header, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuditoriaService } from './auditoria.service';

@ApiTags('auditoria')
@Controller('auditoria')
export class AuditoriaController {
  constructor(private readonly auditoria: AuditoriaService) {}

  private exigirAdmin(req: Request) {
    if ((req.user as { rol?: string } | undefined)?.rol !== 'admin') {
      throw new ForbiddenException('Solo el administrador puede consultar esta auditoría');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('dispositivos')
  dispositivos() {
    return this.auditoria.resumenDispositivos();
  }

  @UseGuards(JwtAuthGuard)
  @Get('firmas')
  @Header('Cache-Control', 'no-store')
  firmas(
    @Req() req: Request,
    @Query('periodo') periodo?: string,
    @Query('dni') dni?: string,
    @Query('limite') limite?: string,
  ) {
    this.exigirAdmin(req);
    if (periodo && !/^\d{6}$/.test(periodo.trim())) throw new BadRequestException('Periodo inválido');
    if (dni && !/^\d{8}$/.test(dni.trim())) throw new BadRequestException('DNI inválido');
    return this.auditoria.listarFirmaEventos({
      periodo: periodo?.trim() || undefined,
      dni: dni?.trim() || undefined,
      limite: limite ? Number(limite) : undefined,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get('firmas/periodos')
  @Header('Cache-Control', 'no-store')
  periodosFirmas(@Req() req: Request) {
    this.exigirAdmin(req);
    return this.auditoria.periodosFirmas();
  }

  @UseGuards(JwtAuthGuard)
  @Get('firmas/resumen')
  @Header('Cache-Control', 'no-store')
  resumenFirmas(
    @Req() req: Request,
    @Query('periodo') periodo: string,
    @Query('busqueda') busqueda?: string,
  ) {
    this.exigirAdmin(req);
    if (!/^\d{4}(0[1-9]|1[0-2])$/.test(periodo ?? '')) {
      throw new BadRequestException('Periodo inválido');
    }
    return this.auditoria.resumenFirmas(periodo, busqueda ?? '');
  }
}
