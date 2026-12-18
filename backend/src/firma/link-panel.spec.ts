import { FirmaService } from './firma.service';
import { tokenPanel, validarTokenPanel } from '../boletas/link-panel';

describe('Enlaces de panel y correo', () => {
  const crear = (estado = 'PENDIENTE') => {
    const boleta = {
      id: 12, tokenVer: 'secreto-aleatorio-por-boleta', tokenFirma: 'correo', estado,
      firmaExpira: new Date(Date.now() - 1000), detalleJson: '{}',
    };
    const repo = { findOne: jest.fn().mockResolvedValue(boleta) };
    const boletas = { nombreTrabajador: () => 'Prueba', dniTrabajador: () => '12345678', leerDetalle: () => ({}) };
    const pdf = { generarBoleta: jest.fn().mockResolvedValue(new Uint8Array()) };
    const servicio = new FirmaService(repo as never, boletas as never, pdf as never, {} as never, {} as never, {} as never, {} as never);
    return { boleta, servicio, pdf };
  };

  it('permite abrir y descargar desde el panel aunque el correo haya vencido', async () => {
    const { boleta, servicio, pdf } = crear();
    const token = tokenPanel(boleta.id, boleta.tokenVer);
    expect((await servicio.infoFirma(token)).firmaExpira).toBeNull();
    await servicio.pdfFirma(token);
    expect(pdf.generarBoleta).toHaveBeenCalled();
    await expect(servicio.infoFirma('correo')).rejects.toThrow('expirado');
  });

  it('conserva la caducidad del correo vigente', async () => {
    const { boleta, servicio } = crear();
    boleta.firmaExpira = new Date(Date.now() + 3600000);
    expect((await servicio.infoFirma('correo')).firmaExpira).toEqual(boleta.firmaExpira);
  });

  it('bloquea el enlace del panel en consulta, PDF y firma si ya fue firmada', async () => {
    const { boleta, servicio } = crear('FIRMADA');
    const token = tokenPanel(boleta.id, boleta.tokenVer);
    await expect(servicio.infoFirma(token)).rejects.toThrow('ya fue firmada');
    await expect(servicio.pdfFirma(token)).rejects.toThrow('ya fue firmada');
    await expect(servicio.firmar(token, 'data:image/png;base64,AAAA', undefined, true)).rejects.toThrow('ya fue firmada');
  });

  it('rechaza enlaces alterados y revoca el anterior cuando cambia tokenVer', async () => {
    const { boleta, servicio } = crear();
    const token = tokenPanel(boleta.id, boleta.tokenVer);
    expect(validarTokenPanel(token, 13, boleta.tokenVer)).toBe(false);
    await expect(servicio.infoFirma(token.replace('panel.12.', 'panel.13.'))).rejects.toThrow('no es válido');
    boleta.tokenVer = 'otro-secreto';
    await expect(servicio.infoFirma(token)).rejects.toThrow('no es válido');
  });
});
