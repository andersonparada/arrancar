import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { finiquitoCalculado } from './planilla-finiquito-dos-relaciones.soporte.js';
import {
  MOTIVO_DE_MAS,
  anular,
  aprobar,
  auditoriasDe,
  calcular,
  complementariaConBono,
  lineaDelBono,
  pagoDeBono,
  personaConFiniquito,
  preparar,
  type Escena,
} from './planilla-doble-pago-de-prestaciones.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';

/** PL-20b: un Bono 14 no se paga dos veces entre el finiquito y la salida a mano. */
const entorno = usarEntornoApi();
let escena: Escena;
let contabilidad: ContabilidadDePlanilla;
let complementaria: string;

const FUENTE = 'Acuerdo de prueba doble pago';

beforeAll(async () => {
  escena = await personaConFiniquito(
    await preparar(entorno, { nombre: 'Doble pago', usuario: 'doblepago', fuente: FUENTE }),
  );
  contabilidad = escena.contabilidad;
  complementaria = await complementariaConBono(contabilidad, {
    originalId: escena.ultimaOrdinaria,
    monto: '10.00',
  });
});

describe('primero el pago a mano y después el finiquito', () => {
  it('el pago a mano dentro de lo ganado se aprueba sin motivo', async () => {
    const aprobada = await aprobar(contabilidad, complementaria);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });

  it('el finiquito calculado antes pide volver a calcular y nombra a la persona', async () => {
    const respuesta = await aprobar(contabilidad, escena.finiquito);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('prestacion_por_recalcular');
    expect(respuesta.cuerpo.error.mensaje).toMatch(/de .+ cambió después de calcular/);
  });

  it('recalculado, y con la línea ajustada a la baja, se aprueba: solo se comparan los cómputos', async () => {
    await calcular(contabilidad, escena.finiquito);
    const { reciboId, lineaId } = await lineaDelBono(escena);
    const ajuste = await contabilidad.cuenta.propietario.patch(
      `${RUTA_DE_PLANILLAS}/${escena.finiquito}/recibos/${reciboId}/lineas/${lineaId}`,
      { monto: '1.00', motivo: 'Se descuenta lo que ya se le adelantó en efectivo' },
    );
    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(200);
    const aprobada = await aprobar(contabilidad, escena.finiquito);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });

  it('no se anula el pago a mano que el finiquito ya restó, y dice cuál', async () => {
    const respuesta = await anular(contabilidad, complementaria);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('pago_ya_restado_por_otra_planilla');
    expect(respuesta.cuerpo.error.mensaje).toContain('finiquito');
  });

  it('anulado primero el finiquito, sí se anula', async () => {
    expect((await anular(contabilidad, escena.finiquito)).estado).toBe(200);
    const respuesta = await anular(contabilidad, complementaria);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });
});

describe('primero el finiquito y después el pago a mano', () => {
  let finiquito: string;
  let otra: string;

  beforeAll(async () => {
    finiquito = await finiquitoCalculado(contabilidad, { desde: '2026-03-13', hasta: '2026-03-13' });
    const aprobado = await aprobar(contabilidad, finiquito);
    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
  });

  const pequena = () => complementariaConBono(contabilidad, { originalId: escena.ultimaOrdinaria, monto: '0.50' });

  it('Q0.50 de más no pide motivo (ENERO-1) y queda en la auditoría como tolerado', async () => {
    const id = await pequena();
    const revision = await contabilidad.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`);
    expect(revision.cuerpo.prestacionesDeMas).toMatchObject([{ tolerada: true }]);
    const aprobada = await aprobar(contabilidad, id);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const [entrada] = await auditoriasDe(id);
    expect(entrada?.anterior.motivo).toBeNull();
    expect(entrada?.anterior.prestacionesDeMas).toMatchObject([{ tolerada: true }]);
  });

  it('con la tolerancia en 0 el mismo exceso pide motivo', async () => {
    const ajuste = 'planilla.aprobacion.tolerancia_prestacion_de_mas';
    const escenario = { entorno, cuenta: contabilidad.cuenta };
    await configurar(escenario, ajuste, 0);
    const id = await pequena();
    const respuesta = await aprobar(contabilidad, id);
    await configurar(escenario, ajuste, 1);
    expect(respuesta.cuerpo.error.codigo).toBe('motivo_de_prestacion_de_mas_requerido');
    const conMotivo = await aprobar(contabilidad, id, { motivoPrestacionDeMas: MOTIVO_DE_MAS });
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
  });

  it('la revisión dice a quién se le paga de más, con las cifras a quien ve montos', async () => {
    otra = await complementariaConBono(contabilidad, { originalId: escena.ultimaOrdinaria, monto: '10.00' });
    const revision = await contabilidad.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${otra}/revision`);
    expect(revision.cuerpo.exigeMotivoPrestacionDeMas).toBe(true);
    expect(revision.cuerpo.prestacionesDeMas).toEqual([
      expect.objectContaining({ prestacion: 'bono_14', periodo: '2025-07-01', tolerada: false }),
    ]);
    expect(revision.cuerpo.prestacionesDeMas[0]).toMatchObject({ deComputo: false, pagado: expect.any(String) });
  });

  it('aprobar pide el motivo y con él queda en la auditoría', async () => {
    const sinMotivo = await aprobar(contabilidad, otra);
    expect(sinMotivo.estado, JSON.stringify(sinMotivo.cuerpo)).toBe(400);
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_prestacion_de_mas_requerido');
    const conMotivo = await aprobar(contabilidad, otra, { motivoPrestacionDeMas: MOTIVO_DE_MAS });
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
    const [entrada] = await auditoriasDe(otra);
    expect(entrada?.anterior.motivo).toBe(MOTIVO_DE_MAS);
    expect(entrada?.anterior.prestacionesDeMas).toHaveLength(1);
  });
});

describe('la captura en pantalla', () => {
  it('avisa del pago de más y de que la planilla termina antes del cierre del período', async () => {
    const borrador = await contabilidad.cuenta.propietario.post(
      `${RUTA_DE_PLANILLAS}/${escena.ultimaOrdinaria}/complementaria`,
      {},
    );
    const { clase: _, ...datos } = await pagoDeBono(contabilidad, { monto: '5000.00', fecha: '2026-03-13' });
    const respuesta = await contabilidad.cuenta.propietario.post(
      `${RUTA_DE_PLANILLAS}/${borrador.cuerpo.id}/aviso-de-prestacion`,
      datos,
    );
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const avisos = respuesta.cuerpo as { codigo: string; mensaje: string }[];
    expect(avisos.map(({ codigo }) => codigo)).toContain('pago_de_prestacion_excede_lo_debido');
    const anticipo = avisos.find(({ codigo }) => codigo === 'anticipo_de_prestacion');
    expect(anticipo?.mensaje).toContain('termina antes del cierre del período');
  });
});
