/**
 * Saldos iniciales de planilla (PL-13): cargar lo acumulado de quien ya trabajaba al corte, corregir y eliminar con su
 * auditoría, la revisión del cierre de la carga (EM-2), el Excel, el permiso de ver montos y el aislamiento entre cuentas.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  rastroDe,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';
import { sinIdentificadores } from './soporte/sin-identificadores.js';

const SALDOS = '/api/planilla/saldos-iniciales';
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let antiguo: { id: string; codigo: string };
let otro: { id: string; codigo: string };
let nuevo: { id: string; codigo: string };
let saldoId: string;

const rutaDeCarga = (parte: string) => `/api/empresas/${cuenta.empresaId}/carga-inicial/${parte}`;

const datosDeSaldo = (trabajadorId: string, cambios: Record<string, unknown> = {}) => ({
  trabajadorId,
  ordinarioDesdeDic: '12000.00',
  ordinarioDesdeJul: '9000.50',
  promedioUltimos6Meses: '2000.00',
  diasDeVacacionesPendientes: '7.50',
  provisionAguinaldo: '1000.00',
  provisionBono14: '1000.00',
  provisionVacaciones: '500.00',
  aguinaldoPagadoDelPeriodo: '250.00',
  promedioDiarioDeVacaciones: '85.00',
  aguinaldoPendientePeriodoAnterior: '300.00',
  bono14PendienteEnCeroConfirmado: true,
  ...cambios,
});

async function darDeAlta(fechaDeInicio: string) {
  const persona = await nuevaPersona(cuenta);
  const alta = altaDeTrabajador(
    { ...escenario, terceroId: persona },
    { relacion: { fechaDeInicio, fechaDeFinEstimada: '2026-12-31' } },
  );
  const respuesta = await cuenta.propietario.post('/api/planilla/trabajadores', alta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const { id, codigo } = respuesta.cuerpo.trabajador;
  return { id: id as string, codigo: codigo as string };
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Saldos PL', usuario: 'propietariosaldospl', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Saldos PL ajena', usuario: 'propietariosaldosplajeno', modulos });
  escenario = await prepararEscenario(cuenta);
  antiguo = await darDeAlta('2025-06-02');
  otro = await darDeAlta('2025-09-01');
  nuevo = await darDeAlta('2026-04-01');
});

describe('sin fecha de inicio', () => {
  it('no se carga nada: primero se fija la fecha de inicio de la empresa', async () => {
    const respuesta = await cuenta.propietario.post(SALDOS, datosDeSaldo(antiguo.id));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('saldo_inicial_sin_fecha_de_inicio');
    const fijada = await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: '2026-03-01',
    });
    expect(fijada.estado).toBe(200);
  });
});

describe('cargar, corregir y eliminar', () => {
  it('carga el saldo de quien ya trabajaba al corte, con el día anterior al inicio como fecha de corte', async () => {
    const respuesta = await cuenta.propietario.post(SALDOS, datosDeSaldo(antiguo.id));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      trabajadorId: antiguo.id,
      trabajadorCodigo: antiguo.codigo,
      fechaDeCorte: '2026-02-28',
      fechaDeInicioDeLaRelacion: '2025-06-02',
      ordinarioDesdeJul: '9000.50',
      diasDeVacacionesPendientes: '7.50',
      isrRetenidoEnElAnio: '0.00',
    });
    saldoId = respuesta.cuerpo.id;
    expect((await cuenta.propietario.get(`${SALDOS}/${saldoId}`)).cuerpo.id).toBe(saldoId);
    expect((await cuenta.propietario.get(SALDOS)).cuerpo).toHaveLength(1);
  });

  it('no se carga dos veces, ni a quien empezó después del corte, ni con montos negativos', async () => {
    const repetido = await cuenta.propietario.post(SALDOS, datosDeSaldo(antiguo.id));
    const posterior = await cuenta.propietario.post(SALDOS, datosDeSaldo(nuevo.id));
    const negativo = await cuenta.propietario.post(SALDOS, datosDeSaldo(otro.id, { provisionVacaciones: '-1.00' }));

    expect(repetido.cuerpo.error.codigo).toBe('saldo_inicial_repetido');
    expect(posterior.cuerpo.error.codigo).toBe('saldo_inicial_sin_relacion_anterior');
    expect(negativo.cuerpo.error.codigo).toBe('saldo_inicial_invalido');
  });

  it('corregir cambia los montos y deja la auditoría con cómo estaba', async () => {
    const { trabajadorId: _, ...cambio } = datosDeSaldo(antiguo.id, { provisionAguinaldo: '1100.00' });

    const respuesta = await cuenta.propietario.put(`${SALDOS}/${saldoId}`, cambio);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.provisionAguinaldo).toBe('1100.00');
    const rastro = await rastroDe('planilla.saldos-iniciales', saldoId);
    expect(rastro.map((r) => r.accion)).toEqual(['corregir']);
    expect(rastro[0]?.anterior).toMatchObject({ provisionAguinaldo: '1000.00' });
  });

  it('eliminar queda en la auditoría y permite cargar otro', async () => {
    const eliminado = await cuenta.propietario.delete(`${SALDOS}/${saldoId}`);

    expect(eliminado.estado).toBe(204);
    expect((await rastroDe('planilla.saldos-iniciales', saldoId)).map((r) => r.accion)).toEqual([
      'corregir',
      'eliminar',
    ]);
    expect((await cuenta.propietario.get(`${SALDOS}/${saldoId}`)).estado).toBe(404);
    const otra = await cuenta.propietario.post(SALDOS, datosDeSaldo(antiguo.id));
    expect(otra.estado).toBe(201);
    saldoId = otra.cuerpo.id;
  });
});

/** Alguien que cambia la fecha y cierra la carga, pero no ve todas las localidades (ni tiene asignada ninguna). */
const usuarioLimitado = (nombres: string) =>
  crearUsuarioConPermisos(entorno, cuenta, {
    nombres,
    apellidos: 'Limitado',
    permisos: ['empresas.ver', 'empresas.editar', 'empresas.carga-inicial.cerrar'],
  });

describe('cambiar la fecha de inicio de la empresa', () => {
  it('rechaza una fecha que deja una relación con saldo iniciada después del corte', async () => {
    const respuesta = await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: '2025-06-02',
    });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('saldo_inicial_con_relacion_posterior');
  });

  it('quien no ve las localidades también la ve rechazada: el chequeo cuenta toda la empresa', async () => {
    const limitado = await usuarioLimitado('Cambia');
    expect((await limitado.get(SALDOS)).estado).toBe(403);

    const respuesta = await limitado.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: '2025-06-02',
    });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('saldo_inicial_con_relacion_posterior');
  });

  it('quien no ve las localidades vuelve a fechar el corte de todos los saldos', async () => {
    const limitado = await usuarioLimitado('Mueve');

    const respuesta = await limitado.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: '2026-03-15',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect((await cuenta.propietario.get(`${SALDOS}/${saldoId}`)).cuerpo.fechaDeCorte).toBe('2026-03-14');
    const devuelta = await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: '2026-03-01',
    });
    expect(devuelta.estado).toBe(200);
    expect((await cuenta.propietario.get(`${SALDOS}/${saldoId}`)).cuerpo.fechaDeCorte).toBe('2026-02-28');
  });
});

describe('Excel', () => {
  it('importa por nombre o código con ensayo, y exporta lo cargado', async () => {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('Saldos iniciales de planilla');
    hoja.addRow([
      'Trabajador',
      'Ordinario desde el 1 de diciembre',
      'Provisión de aguinaldo',
      ...['aguinaldo', 'Bono 14'].map((nombre) => `Confirmo ${nombre} pendiente en Q0 (pagado en su totalidad)`),
    ]);
    hoja.addRow([otro.codigo, 5000, 400, 'Sí', 'Sí']);
    const contenido = Buffer.from(await libro.xlsx.writeBuffer());
    const subir = (ensayo: boolean) =>
      cuenta.propietario.subirImagen('POST', `${SALDOS}/importar?ensayo=${ensayo}`, {
        nombreArchivo: 'saldos.xlsx',
        tipoMime: TIPO_XLSX,
        contenido,
      });
    const ensayo = await subir(true);
    const real = await subir(false);

    expect(ensayo.estado, JSON.stringify(ensayo.cuerpo)).toBe(200);
    expect(real.estado, JSON.stringify(real.cuerpo)).toBe(200);
    const lista = (await cuenta.propietario.get(SALDOS)).cuerpo;
    expect(lista).toHaveLength(2);
    expect(lista.find((s: { trabajadorId: string }) => s.trabajadorId === otro.id)).toMatchObject({
      ordinarioDesdeDic: '5000.00',
      provisionAguinaldo: '400.00',
      provisionBono14: '0.00',
      diasSuspendidosDesdeJul: null, // La plantilla anterior no trae la columna.
    });
    expect((await cuenta.propietario.get(`${SALDOS}/exportar`)).estado).toBe(200);
  });
});

describe('revisión del cierre de la carga', () => {
  it('avisa de quien ya trabajaba al corte y no tiene saldo, y cuenta los saldos sin cifras de dinero', async () => {
    const sinSaldo = await darDeAlta('2025-01-06');

    const revision = (await cuenta.propietario.get(rutaDeCarga('revision-de-cierre'))).cuerpo;

    const modulo = revision.modulos.find((m: { nombreDelModulo: string }) => m.nombreDelModulo === 'Planilla');
    expect(modulo.hallazgos.flatMap((h: { registro?: { id: string } }) => h.registro?.id ?? [])).toEqual([sinSaldo.id]);
    expect(modulo.cifras).toEqual([expect.objectContaining({ clave: 'saldos', tipo: 'cantidad', valor: '2' })]);
    expect(revision.pideMotivo).toBe(false);
  });

  it('quien no ve las localidades recibe las mismas cuentas, y a los que no ve sin nombre', async () => {
    const limitado = await usuarioLimitado('Revisa');

    const revision = (await limitado.get(rutaDeCarga('revision-de-cierre'))).cuerpo;

    const modulo = revision.modulos.find((m: { nombreDelModulo: string }) => m.nombreDelModulo === 'Planilla');
    expect(modulo.cifras).toEqual([expect.objectContaining({ clave: 'saldos', valor: '2' })]);
    expect(modulo.hallazgos.map((h: { registro: unknown }) => h.registro)).not.toContainEqual(expect.anything());
    expect(modulo.hallazgos[0]).toMatchObject({ codigo: 'trabajadores_sin_saldo_inicial' });
    expect(sinIdentificadores(modulo)).not.toMatch(/total_provision|isr_retenido|1000|9000|12000|5000|400\.00/);
  });

  it('con la carga cerrada los saldos ya no se tocan', async () => {
    const cerrada = await cuenta.propietario.post(rutaDeCarga('cerrar'));
    expect(cerrada.estado, JSON.stringify(cerrada.cuerpo)).toBe(200);

    const { trabajadorId: _, ...cambio } = datosDeSaldo(antiguo.id);
    for (const intento of [
      await cuenta.propietario.post(SALDOS, datosDeSaldo(otro.id)),
      await cuenta.propietario.put(`${SALDOS}/${saldoId}`, cambio),
      await cuenta.propietario.delete(`${SALDOS}/${saldoId}`),
    ]) {
      expect(intento.estado).toBe(422);
      expect(intento.cuerpo.error.codigo).toBe('carga_inicial_cerrada');
    }
  });
});

describe('permisos y aislamiento', () => {
  const PERMISOS = ['planilla.saldos-iniciales.ver', 'planilla.saldos-iniciales.exportar'];
  let sinMontos: ClienteApi;

  it('sin ver montos, ni la lista ni el Excel (todo es dinero)', async () => {
    sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Montos',
      permisos: [...PERMISOS, 'empresas.localidades.ver-todas'],
    });

    expect((await sinMontos.get(SALDOS)).estado).toBe(403);
    expect((await sinMontos.get(`${SALDOS}/exportar`)).estado).toBe(403);
    expect((await sinMontos.get(`${SALDOS}/${saldoId}`)).estado).toBe(403);
  });

  it('con ver montos y ver todas las localidades, ve la lista', async () => {
    const conMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Con',
      apellidos: 'Montos',
      permisos: [
        ...PERMISOS,
        'planilla.montos.ver',
        'empresas.localidades.ver-todas',
        'planilla.grupos-de-pago.ver-todos',
      ],
    });

    expect((await conMontos.get(SALDOS)).cuerpo).toHaveLength(2);
  });

  it('otra cuenta no ve ni toca los saldos', async () => {
    expect((await ajena.propietario.get(SALDOS)).cuerpo).toEqual([]);
    expect((await ajena.propietario.get(`${SALDOS}/${saldoId}`)).estado).toBe(404);
  });
});
