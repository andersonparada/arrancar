/**
 * Saldos iniciales de planilla (PL-13), decisión del 2026-12-14: la revisión del cierre avisa de lo incoherente sin
 * mostrar dinero, la empresa puede pedir los totales por tipo de provisión, y la pantalla y su Excel traen los totales
 * (cuadre propio de Planilla), parciales si el usuario no ve todo.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { altaDeTrabajador, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';
import { sinIdentificadores } from './soporte/sin-identificadores.js';

const SALDOS = '/api/planilla/saldos-iniciales';
const TOTALES = `${SALDOS}/totales`;
const CLAVE_MONTOS = '/api/configuracion/planilla.carga_inicial.montos_en_revision';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let propio: { id: string; localidadId: string };
let ajeno: { id: string; localidadId: string };
let limitado: ClienteApi;

async function darDeAlta(fechaDeInicio: string) {
  const escenario = await prepararEscenario(cuenta);
  const terceroId = await nuevaPersona(cuenta);
  const alta = altaDeTrabajador(
    { ...escenario, terceroId },
    { relacion: { fechaDeInicio, fechaDeFinEstimada: '2026-12-31' } },
  );
  const respuesta = await cuenta.propietario.post('/api/planilla/trabajadores', alta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { id: respuesta.cuerpo.trabajador.id as string, localidadId: escenario.localidadId };
}

const modulo = async (cliente: ClienteApi) => {
  const revision = (await cliente.get(`/api/empresas/${cuenta.empresaId}/carga-inicial/revision-de-cierre`)).cuerpo;
  return revision.modulos.find((m: { nombreDelModulo: string }) => m.nombreDelModulo === 'Planilla');
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Saldos coherencia',
    usuario: 'propietariosaldoscoherencia',
    modulos: ['terceros', 'planilla'],
  });
  propio = await darDeAlta('2025-06-02');
  ajeno = await darDeAlta('2025-06-02');
  await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, { fechaDeInicio: '2026-03-01' });
  limitado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Ve',
    apellidos: 'Poco',
    permisos: [
      'planilla.saldos-iniciales.ver',
      'planilla.saldos-iniciales.exportar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.ver',
      'empresas.localidades.ver',
      'empresas.carga-inicial.cerrar',
    ],
  });
  const usuarioId = (await limitado.get('/api/sesion')).cuerpo.usuario.id as string;
  await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [propio.localidadId],
  });
  for (const [persona, aguinaldo] of [
    [propio, '100.00'],
    [ajeno, '50.25'],
  ] as const) {
    const creado = await cuenta.propietario.post(SALDOS, {
      trabajadorId: persona.id,
      ordinarioDesdeDic: '1000.00',
      provisionAguinaldo: aguinaldo,
      isrRetenidoEnElAnio: '777.00',
      aguinaldoPendienteEnCeroConfirmado: true,
      bono14PendienteEnCeroConfirmado: true,
    });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  }
});

describe('avisos de coherencia en la revisión del cierre', () => {
  it('avisa de lo incoherente, nombra solo a quien el usuario ve y no muestra ningún monto', async () => {
    const completa = await modulo(cuenta.propietario);
    const deQuienVe = await modulo(limitado);

    const aviso = (m: typeof completa) =>
      m.hallazgos.find((h: { codigo: string }) => h.codigo === 'sin_promedio_de_seis_meses');
    expect(completa.hallazgos.map((h: { codigo: string }) => h.codigo)).toEqual([
      'sin_promedio_de_seis_meses',
      'ordinario_desde_julio_en_cero',
      'dias_suspendidos_sin_declarar',
      'provision_aguinaldo_no_cuadra',
    ]);
    expect(aviso(completa).nivel).toBe('aviso');
    expect(aviso(completa).mensaje).not.toContain('persona más');
    expect(aviso(deQuienVe).mensaje).toContain('y 1 persona más');
    for (const m of [completa, deQuienVe]) {
      expect(sinIdentificadores(m)).not.toMatch(/777|1000|100\.00|50\.25|isr_retenido/);
      expect(m.cifras.map((c: { clave: string }) => c.clave)).toEqual(['saldos']);
    }
  });

  it('con montos_en_revision en «totales» suma lo que el usuario ve; sin ver montos no hay ninguna cifra de dinero', async () => {
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Cierra',
      apellidos: 'SinMontos',
      permisos: ['empresas.ver', 'empresas.carga-inicial.cerrar'],
    });
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const fijada = await entorno.soporte.put(CLAVE_MONTOS, { nivel: 'empresa', valor: 'totales', motivo: 'Prueba' });
    expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(204);

    const conMontos = await modulo(limitado);
    const sinPermiso = await modulo(sinMontos);
    await entorno.soporte.delete(`${CLAVE_MONTOS}?nivel=empresa&motivo=Prueba`);

    const valores = Object.fromEntries(
      conMontos.cifras.map((c: { clave: string; valor: string }) => [c.clave, c.valor]),
    );
    expect(valores).toMatchObject({ saldos: '2', total_provision_aguinaldo: '100.00', total_provision_bono14: '0.00' });
    expect(sinIdentificadores(conMontos)).not.toContain('777');
    expect(sinPermiso.cifras.map((c: { clave: string }) => c.clave)).toEqual(['saldos']);
    expect(JSON.stringify(sinPermiso)).not.toMatch(/total_provision|100\.00|150\.25/);
  });
});

describe('provisión que no cuadra, con sus cifras', () => {
  it('con la doceava menos lo ya pagado, el ordinario completo y los días en cero, no queda ningún aviso de esos', async () => {
    const [primero, segundo] = (await cuenta.propietario.get(SALDOS)).cuerpo as Array<{ id: string }>;
    for (const { id } of [primero!, segundo!]) {
      const corregido = await cuenta.propietario.put(`${SALDOS}/${id}`, {
        ordinarioDesdeDic: '1200.00',
        ordinarioDesdeJul: '2400.00',
        aguinaldoPagadoDelPeriodo: '40.00',
        diasSuspendidosDesdeDic: '0',
        diasSuspendidosDesdeJul: '3',
        provisionAguinaldo: '60.00',
        provisionBono14: '200.90',
        aguinaldoPendienteEnCeroConfirmado: true,
        bono14PendienteEnCeroConfirmado: true,
      });
      expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
      expect(corregido.cuerpo).toMatchObject({ diasSuspendidosDesdeDic: '0.00', diasSuspendidosDesdeJul: '3.00' });
    }

    const revision = await modulo(cuenta.propietario);

    expect(revision.hallazgos.map((h: { codigo: string }) => h.codigo)).toEqual(['sin_promedio_de_seis_meses']);
  });
});

describe('totales por tipo de provisión', () => {
  it('quien ve todo recibe el total de la empresa', async () => {
    const respuesta = await cuenta.propietario.get(TOTALES);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toEqual({
      saldos: 2,
      aguinaldo: '120.00',
      bono14: '401.80',
      vacaciones: '0.00',
      indemnizacion: '0.00',
      parcial: false,
    });
  });

  it('quien no ve todas las localidades recibe lo suyo y la marca de parcial', async () => {
    const respuesta = await limitado.get(TOTALES);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ saldos: 1, aguinaldo: '60.00', parcial: true });
  });

  it('exige ver montos y el permiso del recurso; sin sesión no hay nada', async () => {
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Montos',
      permisos: ['planilla.saldos-iniciales.ver', 'planilla.saldos-iniciales.exportar'],
    });

    expect((await sinMontos.get(TOTALES)).estado).toBe(403);
    expect((await sinMontos.get(`${TOTALES}/exportar`)).estado).toBe(403);
    expect((await entorno.nuevoCliente().get(TOTALES)).estado).toBe(401);
  });

  it('el Excel trae una fila por tipo de provisión y dice si es parcial', async () => {
    const libroDe = async (cliente: ClienteApi) => {
      const respuesta = await cliente.get(`${TOTALES}/exportar`);
      expect(respuesta.estado).toBe(200);
      const libro = new ExcelJS.Workbook();
      await libro.xlsx.load(respuesta.cuerpo);
      return libro.worksheets[0]!.getSheetValues();
    };

    const todo = JSON.stringify(await libroDe(cuenta.propietario));
    const parcial = JSON.stringify(await libroDe(limitado));

    expect(todo).toContain('Provisión de aguinaldo');
    expect(todo).toContain('Toda la empresa (2 saldos)');
    expect(parcial).toContain('Parcial');
  });
});
