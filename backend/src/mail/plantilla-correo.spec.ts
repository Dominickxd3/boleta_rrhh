import { ICONOS_CORREO } from './iconos-correo';
import {
  htmlDocumentoDisponible,
  iconosUsados,
  htmlDocumentoFirmado,
  primerNombre,
} from './plantilla-correo';

describe('plantilla de correo', () => {
  it('saluda solo con el primer nombre, en formato título', () => {
    expect(primerNombre('DOMINICK SALIM')).toBe('Dominick');
    expect(primerNombre('  ')).toBe('');
    expect(primerNombre(null)).toBe('');
  });

  it('arma el correo de documento disponible con enlace y vigencia, escapando datos', () => {
    const html = htmlDocumentoDisponible({
      documento: 'Boleta de gratificación',
      periodo: 'Diciembre 2026',
      anio: '2026',
      nombres: '<b>ANA</b>',
      url: 'https://x.test/firmar/abc?a=1&b=2',
      horas: 72,
      esGratificacion: true,
    });
    expect(html).toContain('Tu gratificación<br>ya está disponible.');
    expect(html).toContain('href="https://x.test/firmar/abc?a=1&amp;b=2"');
    expect(html).toContain('Válido durante 72 horas');
    expect(html).toContain('Diciembre de 2026');
    expect(html).not.toContain('<b>ANA</b>');
  });

  it('usa el título de boleta de pago para documentos mensuales', () => {
    const html = htmlDocumentoDisponible({
      documento: 'Boleta de pago',
      periodo: 'Noviembre 2026',
      anio: '2026',
      nombres: 'LUIS',
      url: 'https://x.test',
      horas: 48,
      esGratificacion: false,
    });
    expect(html).toContain('Tu boleta de pago<br>ya está disponible.');
    expect(html).toContain('Hola, Luis.');
  });

  it('arma el correo de boleta firmada con la indicación del DNI', () => {
    const html = htmlDocumentoFirmado({
      documento: 'Boleta de pago',
      periodo: 'Noviembre 2026',
      anio: '2026',
    });
    expect(html).toContain('Tu boleta está firmada.');
    expect(html).toContain('PDF cifrado');
    expect(html).toContain('número de DNI');
    expect(html).toContain('Hola.');
  });

  it('solo usa íconos que existen, para poder adjuntarlos', () => {
    const htmls = [
      htmlDocumentoDisponible({
        documento: 'Boleta de pago',
        periodo: 'Noviembre 2026',
        anio: '2026',
        url: 'https://x.test',
        horas: 72,
        esGratificacion: false,
      }),
      htmlDocumentoFirmado({
        documento: 'Boleta de pago',
        periodo: 'Noviembre 2026',
        anio: '2026',
      }),
    ];
    for (const html of htmls) {
      const usados = iconosUsados(html);
      expect(usados.length).toBeGreaterThan(3);
      for (const nombre of usados) expect(ICONOS_CORREO[nombre]).toBeTruthy();
    }
  });
});
