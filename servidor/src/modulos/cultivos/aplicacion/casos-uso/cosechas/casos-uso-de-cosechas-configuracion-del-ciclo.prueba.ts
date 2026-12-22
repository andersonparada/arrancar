import { beforeEach, describe, expect, it } from 'vitest';
import { CoproductoSinPrincipalRechazado } from '../../../dominio/errores-de-cosechas.js';
import { productoDePrueba } from '../../../pruebas/dobles-de-cosechas.js';
import {
  FRIJOL,
  MAIZ,
  armar,
  ciclo,
  configuracion,
  producto,
  registrar,
} from '../../../pruebas/escenario-de-cosechas.soporte.js';

const milpa = () => [
  productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '200' }),
  productoDePrueba({ articuloId: FRIJOL, papel: 'coproducto', precioDeReferencia: '600', cuentaEnProduccion: false }),
];

const frijolSolo = () => registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] });

beforeEach(() => armar(milpa()));

describe('configuración de las cosechas fija por ciclo (CU-7f)', () => {
  it('la primera cosecha copia en el ciclo lo vigente', async () => {
    configuracion.parametros = {
      ...configuracion.parametros,
      subproductoAparte: 'sin_valor',
      sinProduccionEsperada: 'bloquear',
    };

    await registrar();

    expect(ciclo.configuracionDeCosechas).toEqual({
      coproductoAparte: 'equivalente_por_valor',
      subproductoAparte: 'sin_valor',
      sinProduccionEsperada: 'bloquear',
    });
  });

  it('un cambio posterior de la configuración no rige para un ciclo que ya cosechó', async () => {
    await registrar();
    configuracion.parametros = { ...configuracion.parametros, coproductoAparte: 'rechazar' };

    await expect(frijolSolo()).resolves.toMatchObject({ estado: 'vigente' });
  });

  it('un ciclo sin cosechas sí usa la configuración nueva', async () => {
    configuracion.parametros = { ...configuracion.parametros, coproductoAparte: 'rechazar' };

    await expect(frijolSolo()).rejects.toThrow(CoproductoSinPrincipalRechazado);
  });

  it('la copia sigue valiendo aunque el cambio sea de sin_produccion_esperada', async () => {
    await registrar();
    configuracion.parametros = { ...configuracion.parametros, sinProduccionEsperada: 'bloquear' };

    await registrar();

    expect(ciclo.configuracionDeCosechas?.sinProduccionEsperada).toBe('avisar');
  });
});
