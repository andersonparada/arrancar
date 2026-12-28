import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  MOTIVO_DE_MAS,
  aprobar,
  auditoriasDe,
  calcular,
  complementariaConBono,
  personaConFiniquito,
  preparar,
  type Escena,
} from './planilla-doble-pago-de-prestaciones.soporte.js';

/** Recorrido 9: lo pagado a mano por encima de lo que corresponde no sale como línea del finiquito, pero se dice. */
const entorno = usarEntornoApi();
let escena: Escena;
let finiquito: string;
let sinMontos: ClienteApi;

interface Exceso {
  deComputo: boolean;
  corresponde?: string;
  pagado?: string;
}

const revisionDe = async (cliente: ClienteApi) =>
  (await cliente.get(`${RUTA_DE_PLANILLAS}/${finiquito}/revision`)).cuerpo.prestacionesDeMas as Exceso[];

beforeAll(async () => {
  escena = await personaConFiniquito(
    await preparar(entorno, { nombre: 'Bono de mas', usuario: 'bonodemas', fuente: 'Acuerdo bono de mas' }),
  );
  const { contabilidad, ultimaOrdinaria } = escena;
  const complementaria = await complementariaConBono(contabilidad, { originalId: ultimaOrdinaria, monto: '600.00' });
  const aprobada = await aprobar(contabilidad, complementaria, { motivoPrestacionDeMas: MOTIVO_DE_MAS });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  // El finiquito se calculó antes del pago a mano: se vuelve a calcular.
  finiquito = escena.finiquito;
  await calcular(contabilidad, finiquito);
  sinMontos = await crearUsuarioConPermisos(entorno, contabilidad.cuenta, {
    nombres: 'Capataz',
    apellidos: 'Sin montos',
    permisos: PERMISOS_DE_PAGOS,
  });
});

describe('el finiquito de quien ya cobró de más su Bono 14', () => {
  it('lo dice con las cifras a quien ve montos, y sin ellas a quien no', async () => {
    const [exceso] = await revisionDe(escena.contabilidad.cuenta.propietario);
    expect(exceso).toMatchObject({ deComputo: true, pagado: '600.00' });
    expect(Number(exceso!.corresponde)).toBeLessThan(600);

    const [sinCifras] = await revisionDe(sinMontos);
    expect(sinCifras).toMatchObject({ deComputo: true });
    expect(sinCifras).not.toHaveProperty('pagado');
    expect(sinCifras).not.toHaveProperty('corresponde');
  });

  it('pide el motivo para aprobar y deja las cifras en la auditoría', async () => {
    const { contabilidad } = escena;
    const sinMotivo = await aprobar(contabilidad, finiquito);
    expect(sinMotivo.estado, JSON.stringify(sinMotivo.cuerpo)).toBe(400);
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_prestacion_de_mas_requerido');

    const conMotivo = await aprobar(contabilidad, finiquito, { motivoPrestacionDeMas: MOTIVO_DE_MAS });
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
    const entrada = (await auditoriasDe(finiquito)).find(({ anterior }) => anterior.prestacionesDeMas);
    expect(entrada?.anterior.motivo).toBe(MOTIVO_DE_MAS);
    expect(entrada?.anterior.prestacionesDeMas).toEqual([expect.objectContaining({ pagado: '600.00' })]);
  });
});
