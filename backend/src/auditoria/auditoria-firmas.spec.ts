import { AuditoriaController } from './auditoria.controller';

describe('Acceso al reporte de firmas', () => {
  const listarFirmaEventos = jest.fn().mockResolvedValue([]);
  const controller = new AuditoriaController({ listarFirmaEventos } as never);

  it('solo permite consultar al administrador', async () => {
    expect(() => controller.firmas({ user: { rol: 'rrhh' } } as never)).toThrow('Solo el administrador');
    expect(listarFirmaEventos).not.toHaveBeenCalled();
    await controller.firmas({ user: { rol: 'admin' } } as never, '202609', '12345678');
    expect(listarFirmaEventos).toHaveBeenCalledWith({ periodo: '202609', dni: '12345678', limite: undefined });
  });

  it('protege también el resumen de todos los trabajadores', async () => {
    expect(() => controller.resumenFirmas({ user: { rol: 'rrhh' } } as never, '202609')).toThrow('Solo el administrador');
    expect(() => controller.resumenFirmas({ user: { rol: 'admin' } } as never, '202613')).toThrow('Periodo inválido');
  });
});
