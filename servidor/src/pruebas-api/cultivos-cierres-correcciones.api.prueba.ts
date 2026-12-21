/**
 * CU-8, segunda revisión: el corte del período (costos posteriores a la fecha del cierre), los contratos de renta en
 * porcentaje que se cruzan con la vida del ciclo, la baja de la renta a cero y el dinero del cierre sin `costos.ver`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  nuevoCicloDe,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CONTRATOS, cuerpoDeContrato, crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const COSECHAS = '/api/cultivos/cosechas';
const PORCENTAJE = 'cultivos.renta_en_especie.porcentaje';
const AJUSTE = 'cultivos.renta_en_especie.ajuste_al_cerrar';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let bodegaId = '';
let contraparteId = '';

const propietario = () => propietarioDe(e);

async function fijar(clave: string, valor: string): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const respuesta = await entorno.soporte.put(`/api/configuracion/${clave}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

const porcentaje = (cambios: Record<string, unknown> = {}) =>
  cicloConContratoDe(e, contraparteId, {
    ...{ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha', cantidadPorPeriodo: null },
    ...{ porcentajeDeCosecha: '20', fechaDeFin: '2026-08-31' },
    ...cambios,
  });

const cosechar = async (cicloId: string, cantidad: string) => {
  const cosecha = await propietario().post(COSECHAS, {
    cicloId,
    fecha: '2026-05-20',
    bodegaId,
    renglones: [{ articuloId, cantidad, metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
};

const devengar = (contratoId: string, cicloId: string, cantidad: string) =>
  propietario().post(
    `${RUTA}/renta-en-especie`,
    cuerpoDeRentaDe(e, { contratoId, articuloId, cicloId }, { cantidad, valorUnitario: '2.00' }),
  );
const cerrar = (cicloId: string, cuerpo: Record<string, unknown> = {}, cliente: ClienteApi = propietario()) =>
  cliente.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, cuerpo);
const proponer = (cicloId: string, cuerpo: Record<string, unknown> = {}, cliente: ClienteApi = propietario()) =>
  cliente.post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, cuerpo);

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'cierrecorreccion');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  const rubro = await propietario().post('/api/cultivos/rubros', { nombre: 'Arrendamiento', orden: 9, activo: true });
  expect(rubro.estado, JSON.stringify(rubro.cuerpo)).toBe(201);
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño de la Tierra, S. A.');
  await fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
});

afterAll(async () => {
  for (const clave of [PORCENTAJE, AJUSTE])
    await entorno.soporte.delete(`/api/configuracion/${clave}?nivel=empresa&motivo=Limpieza`);
});

describe('el corte del período', () => {
  it('un devengo de renta posterior a la fecha pedida rechaza el cierre y lo lista; en la fecha del último movimiento cierra', async () => {
    const { cicloId, contratoId } = await porcentaje({ fechaDeFin: '2026-12-31' });
    await cosechar(cicloId, '100');
    expect((await devengar(contratoId, cicloId, '20')).estado).toBe(201);

    const propuesta = await proponer(cicloId);
    const enLaCosecha = await cerrar(cicloId, { enLaFechaDeLaUltimaCosecha: true });
    const antes = await cerrar(cicloId, { fecha: '2026-05-25' });
    const cierre = await cerrar(cicloId, { enLaFechaDelUltimoMovimiento: true });

    expect(propuesta.cuerpo.fechaSugerida > '2026-05-20').toBe(true);
    for (const rechazo of [enLaCosecha, antes]) {
      expect(rechazo.estado).toBe(422);
      expect(rechazo.cuerpo.error.codigo, JSON.stringify(rechazo.cuerpo)).toBe('costos_posteriores_al_cierre');
      expect(rechazo.cuerpo.error.detalles.movimientos).toEqual([expect.objectContaining({ tipo: 'asignacion' })]);
    }
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.fecha).toBe(propuesta.cuerpo.fechaSugerida);
  });

  it('un cargo de depreciación posterior a la fecha pedida también rechaza el cierre', async () => {
    const cicloId = await nuevoCicloDe(e);
    await cosechar(cicloId, '100');
    await comoPropietario(
      `insert into cultivos.costos_del_ciclo (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id,
         origen, origen_id, monto, es_reversa)
       values ($1, $2, $3, '2026-06-30', '2026-06-30', $4, 'depreciacion', gen_random_uuid(), 10, false)`,
      [e.siembras.cuenta.empresaId, cicloId, e.siembras.localidadId, e.rubroId],
    );

    const rechazado = await cerrar(cicloId, { enLaFechaDeLaUltimaCosecha: true });
    const cierre = await cerrar(cicloId, { enLaFechaDelUltimoMovimiento: true });

    expect(rechazado.cuerpo.error.codigo, JSON.stringify(rechazado.cuerpo)).toBe('costos_posteriores_al_cierre');
    expect(rechazado.cuerpo.error.detalles.movimientos).toEqual([
      expect.objectContaining({ tipo: 'cargo', fecha: '2026-06-30' }),
    ]);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.fecha).toBe('2026-06-30');
  });
});

describe('los contratos de renta en porcentaje al cerrar', () => {
  /** El contrato viejo vence el 31 de agosto y el nuevo (la temporada siguiente) empieza el 1 de septiembre. */
  async function conContratoNuevo() {
    const ciclo = await porcentaje();
    const nuevo = await propietario().post(
      RUTA_DE_CONTRATOS,
      cuerpoDeContrato(
        { localidadId: e.siembras.localidadId, contraparteId, parcelaIds: ciclo.parcelaIds },
        {
          ...{ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha', cantidadPorPeriodo: null },
          ...{
            unidadDeEspecie: 'quintal',
            producto: 'maíz',
            montoPorPeriodo: null,
            moneda: null,
            montoIncluyeIva: null,
          },
          ...{ porcentajeDeCosecha: '30', fechaDeInicio: '2026-09-01', fechaDeFin: '2027-08-31' },
        },
      ),
    );
    expect(nuevo.estado, JSON.stringify(nuevo.cuerpo)).toBe(201);
    await cosechar(ciclo.cicloId, '100');
    return { ...ciclo, nuevoId: nuevo.cuerpo.id as string };
  }

  it('el contrato nuevo no cobra la cosecha anterior y el vencido sin devengos sí genera faltante', async () => {
    const { cicloId, contratoId } = await conContratoNuevo();

    const propuesta = await proponer(cicloId);

    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    expect(propuesta.cuerpo.ajustesDeRenta).toMatchObject([
      { contratoId, sentido: 'devengar', cantidad: '20.0000', monto: '40.00' },
    ]);
  });

  it('se puede bajar a cero con motivo: queda anotado con monto cero y exigir_manual lo da por resuelto', async () => {
    await fijar(AJUSTE, 'exigir_manual');
    const { cicloId, contratoId } = await conContratoNuevo();
    const baja = { ajustesDeRenta: [{ contratoId, cantidad: '0', motivo: 'El dueño retiró su parte del campo' }] };

    const sinBaja = await cerrar(cicloId);
    const sinMotivo = await cerrar(cicloId, { ajustesDeRenta: [{ contratoId, cantidad: '0' }] });
    const cierre = await cerrar(cicloId, baja);
    await fijar(AJUSTE, 'automatico');

    expect(sinBaja.cuerpo.error?.codigo).toBe('renta_por_ajustar_al_cerrar');
    expect(sinMotivo.cuerpo.error?.codigo).toBe('ajuste_de_renta_invalido');
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.ajustesDeRenta).toMatchObject([
      { cantidad: '0.0000', cantidadPropuesta: '20.0000', monto: '0.00', motivo: baja.ajustesDeRenta[0]!.motivo },
    ]);
    expect(cierre.cuerpo.avisos.map((aviso: { codigo: string }) => aviso.codigo)).toContain('renta_no_devengada');
    const filas = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas;
    expect(filas.map((fila: { origen: string }) => fila.origen)).not.toContain('ajuste_de_renta');
    const reabierto = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Corregir' });
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
  });
});

describe('el dinero del cierre sin cultivos.costos.ver', () => {
  let sinCostos: ClienteApi;

  beforeAll(async () => {
    const cuenta = e.siembras.cuenta;
    sinCostos = await crearUsuarioConPermisos(entorno, cuenta, {
      ...{ nombres: 'Sincostos', apellidos: 'Cierre' },
      permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.cerrar', 'cultivos.ciclos.reabrir'],
    });
    const usuarioId = (await sinCostos.get('/api/sesion')).cuerpo.usuario.id as string;
    await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, {
      localidadIds: [e.siembras.localidadId],
    });
    await propietario().put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] });
  });

  it('rechaza el valor de la renta y el precio en finca con monto_sin_permiso, en la propuesta y al cerrar', async () => {
    const { cicloId, contratoId } = await porcentaje();
    await cosechar(cicloId, '100');
    const valor = { ajustesDeRenta: [{ contratoId, valorUnitario: '9.00' }] };
    const precio = { preciosEnFinca: [{ articuloId, precio: '9.00' }] };

    for (const cuerpo of [valor, precio]) {
      const alProponer = await proponer(cicloId, cuerpo, sinCostos);
      const alCerrar = await cerrar(cicloId, cuerpo, sinCostos);
      expect(alProponer.estado, JSON.stringify(alProponer.cuerpo)).toBe(400);
      expect(alProponer.cuerpo.error.codigo).toBe('monto_sin_permiso');
      expect(alCerrar.cuerpo.error.codigo).toBe('monto_sin_permiso');
    }
    expect((await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.estado).not.toBe('cerrado');
  });

  it('la propuesta y el cierre salen sin valores ni montos, y bajar la cantidad solo pide permiso de cerrar', async () => {
    const { cicloId, contratoId } = await porcentaje();
    await cosechar(cicloId, '100');

    const propuesta = await proponer(cicloId, {}, sinCostos);
    const cierre = await cerrar(
      cicloId,
      { ajustesDeRenta: [{ contratoId, cantidad: '5', motivo: 'Aceptó menos' }] },
      sinCostos,
    );

    expect(propuesta.cuerpo.ajustesDeRenta).toMatchObject([{ cantidad: '20.0000', valorUnitario: null, monto: null }]);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.ajustesDeRenta).toMatchObject([
      { cantidad: '5.0000', valorUnitario: null, monto: null },
    ]);
  });
});
