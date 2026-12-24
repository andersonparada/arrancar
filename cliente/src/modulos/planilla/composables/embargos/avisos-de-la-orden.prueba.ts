import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ResumenDeResoluciones } from '../../servicios/embargos.tipos';
import {
  avisoDeReduccion,
  motivoDelCierre,
  ORDEN_REDUCIDA_O_ACLARADA,
  resolucionPreelegida,
  resolucionQueTermina,
} from './avisos-de-la-orden';
import { datosDeResolucion, resolucionVacia } from './edicion-de-resolucion';

beforeEach(() => setActivePinia(createPinia()));

const levantamiento = () => ({ ...resolucionVacia('2026-12-24'), numero: 'L-1', fecha: '2026-12-24' });

const resolucion = (id: string, tipo: 'levantamiento' | 'reduccion_o_aclaracion', descuentoId = 'o1') => ({
  ...datosDeResolucion({ ...levantamiento(), tipo }),
  ...{ id, descuentoId, sirveParaTerminar: true, rigeDesdeLaFecha: null, sirveParaDevolver: false },
  ...{ anulada: false, motivoDeAnulacion: null },
});
const resumenCon = (...resoluciones: ResumenDeResoluciones['resoluciones']): ResumenDeResoluciones => ({
  resoluciones,
  porSolicitar: '0.00',
  porReintegrar: '0.00',
  autorizadoPorUsted: false,
  terminacion: null,
  pendientes: [],
  retenidoPorOtraOrden: false,
});
const vigente = { id: 'o1', estado: 'vigente' } as const;

describe('qué resolución deja terminar la orden', () => {
  it('una reducción o aclaración no se presenta como levantamiento', () => {
    const resumen = resumenCon(resolucion('r1', 'reduccion_o_aclaracion'));

    expect(avisoDeReduccion(resumen, vigente)).toBe(ORDEN_REDUCIDA_O_ACLARADA);
    expect(ORDEN_REDUCIDA_O_ACLARADA).toContain('sigue vigente');
    expect(motivoDelCierre(resumen.resoluciones[0]!)).not.toContain('dejar de retener');
    expect(resolucionQueTermina(resumen, 'o1')).toBeNull();
    expect(avisoDeReduccion(resumen, { ...vigente, estado: 'terminado' })).toBeNull();
  });

  it('se termina con el levantamiento de su ficha, no con la reducción ni con el que solo la nombra', () => {
    const resumen = resumenCon(
      resolucion('r1', 'reduccion_o_aclaracion'),
      resolucion('r2', 'levantamiento', 'o2'),
      resolucion('r3', 'levantamiento'),
    );

    expect(resolucionQueTermina(resumen, 'o1')?.id).toBe('r3');
    expect(resolucionQueTermina(resumenCon(resolucion('r2', 'levantamiento', 'o2')), 'o1')).toBeNull();
  });

  it('al terminar solo queda elegido el levantamiento de la ficha, si es uno', () => {
    const reduccion = resolucion('r1', 'reduccion_o_aclaracion');
    const ajena = resolucion('r2', 'levantamiento', 'o2');
    const propia = resolucion('r3', 'levantamiento');

    expect(resolucionPreelegida([reduccion, ajena, propia], 'o1')).toBe('r3');
    expect(resolucionPreelegida([reduccion], 'o1')).toBeNull();
    expect(resolucionPreelegida([ajena], 'o1')).toBeNull();
    expect(resolucionPreelegida([propia, resolucion('r4', 'levantamiento')], 'o1')).toBeNull();
  });

  it('una reducción anulada ya no se avisa', () => {
    const anulada = { ...resolucion('r1', 'reduccion_o_aclaracion'), anulada: true };

    expect(avisoDeReduccion(resumenCon(anulada), vigente)).toBeNull();
  });
});
