import { FirmaService } from './firma.service';

describe('Trazabilidad del enlace de firma', () => {
  const boleta = { id: 15, trabajadorId: 9, estado: 'PENDIENTE', tokenFirma: 'enlace', firmaExpira: new Date(Date.now() + 60000), detalleJson: '{}' };
  const repo = { findOne: jest.fn().mockResolvedValue(boleta) };
  const registrarFirmaEvento = jest.fn().mockResolvedValue(undefined);
  const servicio = new FirmaService(
    repo as never,
    { nombreTrabajador: () => 'Trabajador', dniTrabajador: () => '12345678', leerDetalle: () => ({}) } as never,
    {} as never, {} as never, {} as never, {} as never,
    { registrarFirmaEvento } as never,
  );

  it('asocia acceso y casilla con la misma boleta, IP y trabajador', async () => {
    const actor = { ip: '192.0.2.5', userAgent: 'Navegador de prueba' };
    await servicio.infoFirma('enlace', actor);
    await servicio.registrarCasilla('enlace', true, actor);
    expect(registrarFirmaEvento).toHaveBeenNthCalledWith(1, expect.objectContaining({ boletaId: 15, trabajadorId: 9, evento: 'enlace_abierto', ip: actor.ip }));
    expect(registrarFirmaEvento).toHaveBeenNthCalledWith(2, expect.objectContaining({ boletaId: 15, trabajadorId: 9, evento: 'casilla_marcada', ip: actor.ip }));
  });
});
