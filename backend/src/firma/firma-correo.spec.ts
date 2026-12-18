import { FirmaService } from './firma.service';

describe('Firma y envío de correo', () => {
  it('rechaza una firma sin aceptación explícita', async () => {
    const repo = { findOne: jest.fn(), save: jest.fn() };
    const servicio = new FirmaService(repo as never, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never);
    await expect(servicio.firmar('token', 'data:image/png;base64,AAAA')).rejects.toThrow('Debe aceptar');
    expect(repo.findOne).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });
  it.each(['enviado', 'fallido', 'sinEmail', 'sinConfiguracion'])('informa el resultado del correo: %s', async (caso) => {
    const boleta = { id: 1, estado: 'PENDIENTE', trabajador: { nombreCompleto: 'Prueba', email: caso === 'sinEmail' ? '' : 'prueba@example.com' } };
    const repo = { findOne: jest.fn().mockResolvedValue(boleta), save: jest.fn().mockImplementation(async (b) => b),
      query: jest.fn().mockResolvedValueOnce([{ id: 1 }]).mockResolvedValue([]), update: jest.fn().mockResolvedValue({}) };
    const boletas = { nombreTrabajador: () => 'Prueba', dniTrabajador: () => '12345678' };
    const pdf = { generarBoleta: jest.fn().mockResolvedValue(new Uint8Array()), guardarEnDisco: jest.fn().mockResolvedValue('prueba.pdf'), protegerConClave: jest.fn().mockResolvedValue(new Uint8Array()) };
    const mail = { configurado: () => caso !== 'sinConfiguracion', enviarBoletaFirmada: jest.fn(async () => { if (caso === 'fallido') throw new Error('SMTP falló'); return true; }) };
    const auditoria = { registrar: jest.fn().mockResolvedValue(undefined), registrarFirmaEvento: jest.fn().mockResolvedValue(undefined) };
    const servicio = new FirmaService(repo as never, boletas as never, pdf as never, mail as never, { get: () => 'http://localhost' } as never, { emit: jest.fn() } as never, auditoria as never);
    jest.spyOn(servicio as never, 'validarExpirado' as never).mockImplementation(() => undefined);
    const respuesta = await servicio.firmar('token', 'data:image/png;base64,AAAA', undefined, true);
    expect(boleta.estado).toBe('FIRMADA');
    expect(boleta).toEqual(expect.objectContaining({ terminosVersion: 'firma-electronica-v1', terminosAceptadosEn: expect.any(Date) }));
    expect(respuesta.correoEstado).toBe('pendiente');
    await new Promise((resolve) => setImmediate(resolve));
    expect(repo.update).toHaveBeenCalledWith(1, { correoFirmadoEstado: caso === 'enviado' ? 'enviado' : 'pendiente' });
    if (caso !== 'enviado') expect(auditoria.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'correo_boleta_firmada_fallido' }));
  });
});
