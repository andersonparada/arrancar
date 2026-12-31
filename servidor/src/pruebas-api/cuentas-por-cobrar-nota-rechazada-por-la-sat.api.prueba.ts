/**
 * FEL-C18B: la nota de crédito o de débito que la SAT rechaza después de certificada, qué se decide de ella, la otra que
 * se emite y la segunda persona de la rebaja sin devolver.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { hashDeAutorizacionDeVenta } from '../modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/hashes-de-venta.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos } from './soporte/escenarios.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import { certificadaDe, rechazarEnLaSat } from './ventas-con-aceptacion.soporte.js';
import { fijarRebajaSinAutorizacion, type EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { notasDe, usarNotasDeVentaCertificada } from './ventas-notas-de-venta.soporte.js';
import { crearPersona } from './ventas-vcj8.soporte.js';
import { AUTORIZACIONES, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const certificadas = usarNotasDeVentaCertificada(entorno);
const { dueno, nota, venderANit } = certificadas;

let e: EscenarioConCertificador;
let motor: ReturnType<typeof certificadas.motorNuevo>;
let encargado: string;
let soloVer: Awaited<ReturnType<typeof crearUsuarioConPermisos>>;

beforeAll(async () => {
  certificadas.motorNuevo();
  e = await certificadas.preparar('notarechazada');
  // Antes que los demás: iniciar sesión tiene un límite por minuto.
  soloVer = await crearUsuarioConPermisos(entorno, e.cuenta, {
    ...{ nombres: 'Lidia', apellidos: 'Lectora' },
    permisos: ['cuentas-por-cobrar.ventas.ver', 'cuentas-por-cobrar.cajas.ver-todas'],
  });
  const permisos = ['notas-de-venta.crear', 'cajas.ver', 'cajas.ver-todas'];
  const persona = await crearPersona(entorno, e, { nombres: 'Irene', permisos });
  encargado = persona.usuario;
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = certificadas.motorNuevo();
});

const rechazadasDe = async (ventaId: string) =>
  (await dueno().get(`${VENTAS}/${ventaId}/notas-rechazadas`)).cuerpo as Record<string, unknown>[];

const decidir = (ventaId: string, id: unknown, datos: Record<string, unknown>) =>
  dueno().post(`${VENTAS}/${ventaId}/notas-rechazadas/${id as string}/decidir`, datos);

const emitirOtra = (ventaId: string, id: unknown) =>
  dueno().post(`${VENTAS}/${ventaId}/notas-rechazadas/${id as string}/emitir`, {});

/** Lo que hay en el libro y en la cartera de la venta y sus notas. */
const rastro = (ventaId: string) =>
  comoPropietario<{ donde: string; tipo: string; estado: string; total: string }>(
    `with factura as (
       select l.documento_afectado_id as id from cuentas_por_cobrar.notas_de_venta n
         join cuentas_por_cobrar.certificaciones_fel c on c.id = n.certificacion_id
         join libro_de_ventas.documentos l on l.id = c.documento_de_libro_id
        where n.venta_id = $1
     ), notas as (
       select * from libro_de_ventas.documentos where documento_afectado_id in (select id from factura)
     )
     select 'libro' as donde, tipo, estado, total::text as total from notas
     union all
     select 'cartera', d.clase, d.estado, d.total::text from cuentas_por_cobrar.documentos d
      where d.documento_id in (select id from notas)
     order by 1, 2, 3, 4`,
    [ventaId],
  );

async function pedirYCertificar(cambios: Record<string, unknown>) {
  const venta = await venderANit();
  const pedida = await dueno().post(notasDe(venta.id), await nota(venta.id, cambios));
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
  await trabajar(motor);
  return { ventaId: venta.id, solicitud: await certificadaDe(pedida.cuerpo.id) };
}

const rebajaRechazada = async () => {
  const datos = await pedirYCertificar({ clase: 'rebaja', monto: '112.00' });
  await rechazarEnLaSat(e, datos.solicitud.id);
  const [rechazada] = await rechazadasDe(datos.ventaId);
  return { ...datos, rechazada: rechazada! };
};

describe('rebaja rechazada por la SAT', () => {
  it('deja de rebajar el IVA sin tocar la cartera, y volver a cobrar devuelve la deuda', async () => {
    const { ventaId, rechazada } = await rebajaRechazada();
    expect(rechazada).toMatchObject({
      ...{ origen: 'nota_de_venta', debito: false, decision: null, total: '112.00', faltaConfirmarElMes: false },
      ...{ decisiones: ['mantener', 'volver_a_cobrar'], puedeEmitirOtra: true },
    });
    const { notas } = (await dueno().get(notasDe(ventaId))).cuerpo;
    expect(notas).toMatchObject([{ rechazadaPorLaSat: true }]);
    const antes = await rastro(ventaId);
    expect(antes).toContainEqual({ donde: 'libro', tipo: 'nota_de_credito', estado: 'anulado', total: '112.00' });
    expect(antes).toContainEqual({ donde: 'cartera', tipo: 'abono', estado: 'vigente', total: '112.00' });

    const anular = await dueno().post(`${VENTAS}/${ventaId}/anular`, {
      ...{ motivo: 'Venta mal hecha', mercaderia: { volvio: true }, autorizacionId: e.clienteId },
    });
    expect(anular.cuerpo.error.codigo, JSON.stringify(anular.cuerpo)).toBe('rebaja_rechazada_sin_resolver');
    expect((await decidir(ventaId, rechazada['id'], { decision: 'volver_a_cobrar', motivo: 'x' })).estado).toBe(400);
    const decidida = await decidir(ventaId, rechazada['id'], {
      ...{ decision: 'volver_a_cobrar', motivo: 'El cliente acepta pagar completo' },
    });
    expect(decidida.estado, JSON.stringify(decidida.cuerpo)).toBe(204);
    expect(await rastro(ventaId)).toContainEqual(
      expect.objectContaining({ donde: 'cartera', tipo: 'abono', estado: 'anulado' }),
    );
    expect(await rechazadasDe(ventaId)).toMatchObject([
      { decision: 'volver_a_cobrar', decisiones: [], puedeEmitirOtra: false },
    ]);
  });

  it('emitir otra nota la registra sin volver a rebajar la cartera', async () => {
    const { ventaId, rechazada } = await rebajaRechazada();
    const emitida = await emitirOtra(ventaId, rechazada['id']);
    expect(emitida.estado, JSON.stringify(emitida.cuerpo)).toBe(204);
    expect(await rechazadasDe(ventaId)).toMatchObject([{ enTramite: true, decisiones: [] }]);
    await trabajar(motor);

    const [despues] = await rechazadasDe(ventaId);
    expect(despues).toMatchObject({ enTramite: false, errorDeLaNueva: null, puedeEmitirOtra: false });
    expect(despues!['reemplazadaPor']).toEqual(expect.any(String));
    const documentos = await rastro(ventaId);
    expect(documentos.filter((d) => d.donde === 'libro' && d.tipo === 'nota_de_credito')).toMatchObject([
      { estado: 'anulado' },
      { estado: 'vigente', total: '112.00' },
    ]);
    expect(documentos.filter((d) => d.donde === 'cartera')).toHaveLength(1);
  });

  it('solo decide quien puede pedir la nota', async () => {
    const { ventaId, rechazada } = await rebajaRechazada();
    const lista = await soloVer.get(`${VENTAS}/${ventaId}/notas-rechazadas`);
    expect(lista.cuerpo).toMatchObject([{ decisiones: [], puedeEmitirOtra: false }]);
    const ruta = `${VENTAS}/${ventaId}/notas-rechazadas/${rechazada['id'] as string}/decidir`;
    expect((await soloVer.post(ruta, { decision: 'mantener', motivo: 'Se respeta' })).estado).toBe(403);
  });
});

/** Autoriza el encargado; la huella la calcula el servidor con la venta y el monto. */
async function autorizar(ventaId: string, monto: string): Promise<string> {
  const respuesta = await dueno().post(AUTORIZACIONES, {
    ...{ cajaId: e.cajaId, accion: 'rebajar_venta', usuario: encargado, contrasena: CONTRASENA_DE_PRUEBA },
    ...{ monto, rebajaDeVenta: { ventaId } },
    hashDeOperacion: hashDeAutorizacionDeVenta({
      ...{ accion: 'rebajar_venta', cajaId: e.cajaId, referencia: ventaId, montoEnCentavos: 1 },
    }),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.autorizacionId as string;
}

describe('nota de débito rechazada por la SAT', () => {
  const debitoRechazado = async () => {
    const datos = await pedirYCertificar({ clase: 'debito', monto: '56.00' });
    await rechazarEnLaSat(e, datos.solicitud.id);
    const [rechazada] = await rechazadasDe(datos.ventaId);
    return { ...datos, rechazada: rechazada! };
  };

  it('mantener el cobro conserva el cargo y el IVA', async () => {
    const { ventaId, rechazada } = await debitoRechazado();
    expect(rechazada).toMatchObject({ debito: true, decisiones: ['mantener', 'sin_efecto'] });
    const decidida = await decidir(ventaId, rechazada['id'], { decision: 'mantener', motivo: 'El flete se cobra' });
    expect(decidida.estado, JSON.stringify(decidida.cuerpo)).toBe(204);
    expect(await rastro(ventaId)).toContainEqual(
      expect.objectContaining({ donde: 'libro', tipo: 'nota_de_debito', estado: 'vigente' }),
    );
    expect(await rechazadasDe(ventaId)).toMatchObject([{ decision: 'mantener', decisiones: ['sin_efecto'] }]);
  });

  it('emitir otra la sustituye en el libro sin segundo cargo', async () => {
    const { ventaId, rechazada } = await debitoRechazado();
    const emitida = await emitirOtra(ventaId, rechazada['id']);
    expect(emitida.estado, JSON.stringify(emitida.cuerpo)).toBe(204);
    await trabajar(motor);

    expect(await rechazadasDe(ventaId)).toMatchObject([{ reemplazadaPor: expect.any(String), errorDeLaNueva: null }]);
    const documentos = await rastro(ventaId);
    expect(documentos).toMatchObject([
      { donde: 'cartera', estado: 'vigente', total: '56.00' },
      { donde: 'libro', tipo: 'nota_de_debito', estado: 'vigente' },
    ]);
  });

  it('dejarlo sin efecto pide otra persona y quita el cargo y el IVA', async () => {
    const { ventaId, rechazada } = await debitoRechazado();
    await fijarRebajaSinAutorizacion(entorno, e.cuenta.empresaId, 0);
    const datos = { decision: 'sin_efecto', motivo: 'No se va a cobrar' };
    expect((await decidir(ventaId, rechazada['id'], datos)).cuerpo.error.codigo).toBe('autorizacion_requerida');
    const autorizacionId = await autorizar(ventaId, '56.00');
    const decidida = await decidir(ventaId, rechazada['id'], { ...datos, autorizacionId });
    expect(decidida.estado, JSON.stringify(decidida.cuerpo)).toBe(204);
    const documentos = await rastro(ventaId);
    expect(documentos).toContainEqual(expect.objectContaining({ tipo: 'nota_de_debito', estado: 'anulado' }));
    expect(documentos).toContainEqual(expect.objectContaining({ donde: 'cartera', estado: 'anulado' }));
    await fijarRebajaSinAutorizacion(entorno, e.cuenta.empresaId, 1_000_000);
  });
});

describe('segunda persona de la rebaja sin devolver', () => {
  it('pasado lo configurado la rebaja no se pide sin autorización, y con ella sí', async () => {
    const venta = await venderANit();
    await fijarRebajaSinAutorizacion(entorno, e.cuenta.empresaId, 0);
    const cuerpo = await nota(venta.id, { clase: 'rebaja', monto: '20.00' });
    const revision = await dueno().post(`${notasDe(venta.id)}/revisar`, cuerpo);
    expect(revision.cuerpo).toMatchObject({ pideSegundaPersona: true });
    expect((await dueno().post(notasDe(venta.id), cuerpo)).cuerpo.error.codigo).toBe('autorizacion_requerida');
    const autorizacionId = await autorizar(venta.id, '20.00');
    const pedida = await dueno().post(notasDe(venta.id), { ...cuerpo, autorizacionId });
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    const debito = await nota(venta.id);
    const delDebito = await dueno().post(`${notasDe(venta.id)}/revisar`, debito);
    expect(delDebito.cuerpo.pideSegundaPersona ?? false).toBe(false);
    await fijarRebajaSinAutorizacion(entorno, e.cuenta.empresaId, 1_000_000);
  });
});
