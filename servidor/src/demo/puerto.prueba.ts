import { createServer, type AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { exigirPuertoLibre } from './puerto.js';

it('un puerto ocupado se dice en español y, al soltarlo, queda libre para usarlo', async () => {
  const otro = createServer();
  await new Promise<void>((listo) => otro.listen(0, '127.0.0.1', listo));
  const { port } = otro.address() as AddressInfo;

  await expect(exigirPuertoLibre(port)).rejects.toThrow(`El puerto ${port} está ocupado`);

  await new Promise((listo) => otro.close(listo));
  await expect(exigirPuertoLibre(port)).resolves.toBeUndefined();
});
