/**
 * PL-EMB-1, 3a (`docs/modulos/diseno-planilla.md` §43.3 c): con otra orden vigente, una sola persona no termina, no
 * anula, no baja la cuota ni mueve las fechas; tampoco por SQL con el rol de la aplicación.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { empresaParaEmbargos, type EmpresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';

const entorno = usarEntornoApi();
let base: EmpresaParaEmbargos;
let alimentos: string;
let comun: string;

beforeAll(async () => {
  base = await empresaParaEmbargos(entorno, 'Segunda persona');
  alimentos = (await base.registrar({ clase: 'embargo_alimentos' })).id;
  comun = (await base.registrar({ expediente: '01234-2026-00002' })).id;
});

const codigoDe = (respuesta: { cuerpo: unknown }) => (respuesta.cuerpo as { error: { codigo: string } }).error.codigo;
const avisos = (respuesta: { cuerpo: unknown }) =>
  (respuesta.cuerpo as { advertencias: { codigo: string }[] }).advertencias.map((aviso) => aviso.codigo);

describe('habiendo otra orden vigente', () => {
  it('terminar pide la resolución, queda solicitado y lo cierra otra persona', async () => {
    const sinResolucion = await base.pedir(alimentos, 'terminar');
    const resolucionId = await registrarLevantamiento(base.cuenta.propietario, alimentos);
    const solicitado = await base.pedir(alimentos, 'terminar', { resolucionId });
    const [solicitud] = await base.pendientes(alimentos);
    const propia = await base.autorizar(solicitud!.id, base.cuenta.propietario);

    expect(codigoDe(sinResolucion)).toBe('resolucion_requerida');
    expect(avisos(solicitado)).toContain('queda_por_autorizar');
    expect((await base.ficha(alimentos)).estado).toBe('vigente');
    expect(codigoDe(propia)).toBe('autoriza_otra_persona');
    const terminada = `estado = 'terminado', causa_del_cierre = 'manual', resolucion_de_cierre_id = '${resolucionId}'`;
    await expect(base.escribir(alimentos, terminada)).rejects.toThrow(/cambio_sin_autorizar/);
    const rechazada = await base.autorizador.post(
      `/api/planilla/autorizaciones-de-embargos/${solicitud!.id}/resolver`,
      { decision: 'rechazar' },
    );
    expect(rechazada.estado, JSON.stringify(rechazada.cuerpo)).toBe(200);
  });

  it('anular queda solicitado y la orden sigue', async () => {
    const solicitado = await base.pedir(comun, 'anular');

    expect(avisos(solicitado)).toContain('queda_por_autorizar');
    expect((await base.ficha(comun)).estado).toBe('vigente');
    await expect(base.escribir(comun, "estado = 'anulado', causa_del_cierre = 'anulacion'")).rejects.toThrow(
      /cambio_sin_autorizar/,
    );
  });

  it('bajar la cuota o correr el inicio conserva lo de antes hasta que otra persona lo autoriza', async () => {
    const corregido = await base.corregir(alimentos, { clase: 'embargo_alimentos', cuota: '40.00' });
    const [solicitud] = await base.pendientes(alimentos);

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(avisos(corregido)).toContain('queda_por_autorizar');
    expect((await base.ficha(alimentos)).cuota).toBe('100.00');
    await expect(base.escribir(alimentos, 'cuota = 40')).rejects.toThrow(/cambio_sin_autorizar/);
    await expect(base.escribir(alimentos, "fecha_de_inicio = '2026-06-01'")).rejects.toThrow(/cambio_sin_autorizar/);
    const autorizada = await base.autorizar(solicitud!.id);
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    expect((await base.ficha(alimentos)).cuota).toBe('40.00');
  });

  it('correr la fecha de recepción frente a otra de su clase queda por autorizar', async () => {
    await base.registrar({ expediente: '01234-2026-00003' });
    const cambios = { expediente: '01234-2026-00002', fechaDeNotificacion: '2026-01-05' };
    const corregido = await base.corregir(comun, cambios);
    const solicitudes = await base.pendientes(comun);

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect((await base.ficha(comun)).fechaDeNotificacion).toBe('2026-02-20');
    expect(solicitudes.map((solicitud) => solicitud.tipo)).toContain('corregir_recepcion');
    await expect(base.escribir(comun, "fecha_de_notificacion = '2026-01-05'")).rejects.toThrow(/cambio_sin_autorizar/);
  });

  it('el registro no cambia de autor ni deja de ser un embargo', async () => {
    await expect(base.escribir(comun, "clase = 'prestamo_de_tercero'")).rejects.toThrow(/autoria_de_embargo_fija/);
    await expect(base.escribir(comun, 'creado_por = gen_random_uuid()')).rejects.toThrow(/autoria_de_embargo_fija/);
  });
});
