import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { MailService } from './mail.service';

describe('Registro de envíos', () => {
  it.each([true, false])('registra el resultado real (éxito: %s)', async (exito) => {
    const query = jest.fn().mockResolvedValue([{ id: 42 }]);
    const db = { isInitialized: true, query } as unknown as DataSource;
    const servicio = new MailService(new ConfigService(), db);
    const enviar = jest.fn(async () => {
      expect(query.mock.calls[0][0]).toContain("'pendiente'");
      if (!exito) throw new Error('rechazo permanente');
    });
    const promesa = servicio['enviarRegistrado']('boleta', 'prueba@example.com', enviar);
    if (exito) await expect(promesa).resolves.toBeUndefined();
    else await expect(promesa).rejects.toThrow('rechazo permanente');
    expect(query.mock.calls[1][1]).toEqual([exito ? 'enviado' : 'fallido', 42]);
  });
});
