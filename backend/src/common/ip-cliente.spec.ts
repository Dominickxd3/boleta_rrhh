import { esIpInterna, ipCliente, normalizarIp } from './ip-cliente';

describe('ipCliente', () => {
  it('quita el puerto que añade IIS', () => {
    expect(normalizarIp('192.168.254.1:47292')).toBe('192.168.254.1');
    expect(normalizarIp('[::1]:443')).toBe('::1');
    expect(normalizarIp('::ffff:10.0.0.5')).toBe('10.0.0.5');
  });

  it('prefiere la IP pública de la cadena de proxies', () => {
    expect(ipCliente({ 'x-forwarded-for': '181.65.10.20:5000, 192.168.254.1:47292' }, '::1')).toBe('181.65.10.20');
    expect(ipCliente({ 'x-forwarded-for': '192.168.254.1:47292' }, '::1')).toBe('192.168.254.1');
    expect(ipCliente({ 'cf-connecting-ip': '200.1.2.3' }, '::1')).toBe('200.1.2.3');
  });

  it('reconoce redes internas', () => {
    expect(esIpInterna('192.168.254.1')).toBe(true);
    expect(esIpInterna('172.20.1.1')).toBe(true);
    expect(esIpInterna('181.65.10.20')).toBe(false);
  });
});
