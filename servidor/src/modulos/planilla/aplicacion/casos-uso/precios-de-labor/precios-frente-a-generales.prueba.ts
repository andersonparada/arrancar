import { beforeEach, describe, expect, it } from 'vitest';
import { finca } from '../../../pruebas/dobles-de-labores.js';
import { escenarioDePrecios, HOY, operador, vista } from '../../../pruebas/escenario-de-precios.js';
import type { SolicitudDePrecio } from '../../dto/labor.dto.js';
import { AnularPrecioDeLabor } from './anular-precio.js';

const DIEZ_DIAS_ANTES = '2026-12-13';
const PRIMERO = '2027-01-01';
const QUINCE = '2027-01-15';
const escenario = escenarioDePrecios();
const { poner } = escenario;
let mundo: typeof escenario.mundo;
let forma: string;

const general = (precio: string, vigenteDesde = HOY, cambios: Partial<SolicitudDePrecio> = {}) =>
  poner(forma, { precio, vigenteDesde, ...cambios });
const enSur = (precio: string, vigenteDesde = HOY, cambios: Partial<SolicitudDePrecio> = {}) =>
  general(precio, vigenteDesde, { localidadId: 'sur', ...cambios });
const anular = (precioId: string, comoVe = vista) =>
  new AnularPrecioDeLabor(mundo.dependencias).ejecutar(operador, { precioId, motivo: 'mal escrito' }, comoVe);
const MOTIVO = { motivo: 'acuerdo con la cuadrilla' };

beforeEach(async () => {
  mundo = await escenario.reiniciar();
  forma = await escenario.crearForma();
  await general('10', DIEZ_DIAS_ANTES);
});

describe('un general mayor que el primer precio propio de una finca, que empieza después', () => {
  it('se rechaza, dice cómo salir y no guarda nada', async () => {
    await enSur('12', PRIMERO);

    await expect(general('15')).rejects.toMatchObject({
      codigo: 'precio_posterior_menor',
      message:
        'Con este precio general, Sur bajaría de Q15.00 a Q12.00 el 01/01/2027, y ese precio no tiene motivo. Si Sur no va a cobrar Q15.00, póngale antes su precio propio desde el 23/12/2026. Si sí lo va a cobrar, anule el de Q12.00, ponga el general y vuelva a poner el de Sur con su motivo.',
      detalles: { fincas: [{ finca: 'Sur', localidadId: 'sur', precio: '12', desde: PRIMERO }] },
    });
    expect(mundo.precios.filas).toHaveLength(2);
  });

  it('se acepta si el precio de la finca lleva motivo', async () => {
    await enSur('8', PRIMERO, MOTIVO);

    await expect(general('15')).resolves.toBeDefined();
  });

  it('se acepta si la finca ya tiene un precio propio que rige, y avisa', async () => {
    await enSur('12');
    await enSur('13', PRIMERO);

    const { avisos } = await general('15', '2026-12-24');

    expect(avisos.map((aviso) => aviso.mensaje)).toContain(
      'Este precio general no cambia el de Sur, que tiene uno propio de Q12.00 desde el 23/12/2026.',
    );
  });

  it('si hay otro general en medio, cuenta ese', async () => {
    await general('9', '2027-01-05', MOTIVO);
    await enSur('9.50', QUINCE);

    await expect(general('15', '2027-01-02')).resolves.toBeDefined();
  });

  it('sin permiso de montos ni la finca, no salen nombre ni precio', async () => {
    await enSur('12', PRIMERO);
    const sinMontos = general('15').catch((error: Error) => error.message);
    await expect(sinMontos).resolves.toContain('Q12.00');

    const oculto = poner(forma, { precio: '15' }, { verPrecios: false });
    await expect(oculto).rejects.toThrow('Sur bajaría el 01/01/2027');
    await expect(oculto).rejects.not.toThrow('Q1');

    mundo.escenario.localidades = [finca('norte', 'Norte')];
    await expect(general('15')).rejects.toMatchObject({
      message:
        'Con este precio general, una finca que usted no tiene asignada bajaría, y el precio que ya tiene cargado no lleva motivo. Pida el cambio a quien la tenga.',
      detalles: { fincas: [{ finca: null, localidadId: null, precio: null }] },
    });
  });
});

describe('falta el motivo', () => {
  it('dice de cuánto a cuánto baja la finca y de dónde venía', async () => {
    await general('15', PRIMERO);

    await expect(enSur('12', QUINCE)).rejects.toThrow(
      'Sur baja de Q15.00 (precio general desde el 01/01/2027) a Q12.00 desde el 15/01/2027: escriba el motivo de la rebaja (de 10 a 300 letras).',
    );
  });
});

describe('anular un precio que deja al siguiente como rebaja sin motivo', () => {
  async function sobreUnAlza() {
    await general('15', '2027-01-05');
    const { precio } = await enSur('11', PRIMERO);
    await enSur('13', QUINCE);
    return precio.id;
  }

  it('el de una finca: se rechaza y sigue vigente', async () => {
    const id = await sobreUnAlza();

    await expect(anular(id)).rejects.toThrow(
      'Si anula este precio, Sur bajaría de Q15.00 (precio general desde el 05/01/2027) a Q13.00 el 15/01/2027, y ese precio no tiene motivo. Anule primero el de Q13.00 y, después de anular este, vuelva a ponerlo con su motivo.',
    );
    expect((await mundo.precios.obtener(id)).estado).toBe('vigente');
  });

  it('un general: se rechaza si el siguiente quedaría debajo del anterior', async () => {
    await general('20');
    const { precio } = await general('12', PRIMERO, MOTIVO);
    await general('13', QUINCE);

    await expect(anular(precio.id)).rejects.toThrow('el precio general bajaría de Q20.00');
  });

  it('un general que la finca cobraría antes de su precio propio', async () => {
    const { precio } = await general('8', PRIMERO, MOTIVO);
    await enSur('9', QUINCE);

    await expect(anular(precio.id)).rejects.toThrow('Sur bajaría');
  });

  it('se anula si no deja ninguna rebaja, y sin permiso no devuelve la cifra', async () => {
    const { precio } = await general('15', PRIMERO);

    await expect(anular(precio.id, { verPrecios: false })).resolves.toMatchObject({ precio: null, estado: 'anulado' });
  });
});
