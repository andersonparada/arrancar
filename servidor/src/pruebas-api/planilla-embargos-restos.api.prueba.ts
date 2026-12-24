/**
 * PL-EMB-1, restos de los pasos 1 a 3 (`docs/modulos/diseno-planilla.md` §43.14): la resolución anulada sigue a la vista,
 * el aviso del levantamiento registrado en otra orden, el expediente en el recibo y la fecha del oficio al autorizar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { PERMISOS_PARA_AUTORIZAR, levantamiento } from './soporte/devolucion-de-embargo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS, planillaConDias } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  calcular,
  codigoDe,
  otraOrden,
  prepararEmbargoRetenido,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';
import { herramientasDe, oficioCompleto } from './planilla-embargos-correcciones.soporte.js';

const entorno = usarEntornoApi();

let base: EmbargoRetenido;
let otraId: string;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Restos de embargos', { oficioFecha: '2026-02-01' });
  otraId = (await otraOrden(base)).id;
});

const rutaDeResoluciones = (descuentoId: string) => `${RUTA_DE_DESCUENTOS}/${descuentoId}/resoluciones`;
const resolucionesDe = async (descuentoId: string) =>
  (await base.cuenta.propietario.get(rutaDeResoluciones(descuentoId))).cuerpo;

describe('una resolución anulada', () => {
  it('se sigue listando con su motivo y ya no sirve para nada', async () => {
    const registrada = await base.cuenta.propietario.post(rutaDeResoluciones(base.embargoId), levantamiento());
    const motivo = 'Se registró en la orden equivocada';

    // Con dinero retenido la anula otra persona, no quien la registró.
    const otra = await crearUsuarioConPermisos(entorno, base.cuenta, {
      nombres: 'Segunda',
      apellidos: 'De resoluciones',
      permisos: [...PERMISOS_PARA_AUTORIZAR, 'planilla.descuentos.editar'],
    });
    const anulada = await otra.post(`/api/planilla/resoluciones-de-embargos/${registrada.cuerpo.id}/anular`, {
      motivo,
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    const resumen = await resolucionesDe(base.embargoId);
    expect(resumen.terminacion).toBeNull();
    expect(resumen.resoluciones).toMatchObject([
      { anulada: true, motivoDeAnulacion: motivo, sirveParaTerminar: false, sirveParaDevolver: false },
    ]);
  });
});

describe('el expediente en el recibo', () => {
  const lineaDelEmbargo = async (cliente: EmbargoRetenido['aprobador']) => {
    const [recibo] = (await cliente.get(`${RUTA_DE_PLANILLAS}/${base.planillaId}/recibos`)).cuerpo;
    return (recibo.lineas as Array<{ naturaleza: string; expedienteDelEmbargo?: string | null }>).find((linea) =>
      linea.naturaleza.startsWith('embargo'),
    )!;
  };

  it('solo lo recibe quien ve embargos', async () => {
    expect((await lineaDelEmbargo(base.cuenta.propietario)).expedienteDelEmbargo).toBeTruthy();
    expect((await lineaDelEmbargo(base.aprobador)).expedienteDelEmbargo).toBeNull();
  });
});

describe('un levantamiento registrado en otra orden que nombra esta', () => {
  it('la planilla avisa sin darlo por hecho', async () => {
    const registrada = await base.cuenta.propietario.post(
      rutaDeResoluciones(otraId),
      levantamiento({
        numero: 'L-9',
        favoreceAEsta: false,
        otrasOrdenes: [{ descuentoId: base.embargoId, favorecida: false }],
      }),
    );
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    const planillaId = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 1 });

    const calculada = await calcular(base, planillaId);

    const codigos = (calculada.cuerpo.advertencias as { codigo: string }[]).map((aviso) => aviso.codigo);
    expect(codigos).toContain('orden_nombrada_en_levantamiento');
  });
});

describe('autorizar una recepción anterior al oficio que se completó mientras esperaba', () => {
  it('pide otra solicitud y la fecha no cambia', async () => {
    const uso = herramientasDe(base);
    await uso.cambiar(base.embargoId, 'recepcion', { fechaDeNotificacion: '2026-02-10' });
    const [solicitud] = await uso.pendientes(base.embargoId);
    const oficio = oficioCompleto({ fechaDeNotificacion: '2026-02-20', oficioFecha: '2026-02-15' });
    const corregido = await uso.cambiar(base.embargoId, 'oficio', oficio);
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);

    const respuesta = await uso.autorizar(solicitud!.id);

    expect(codigoDe(respuesta)).toBe('autorizacion_desactualizada');
    expect((await uso.ficha(base.embargoId)).fechaDeNotificacion).toBe('2026-02-20');
  });
});
