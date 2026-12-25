/**
 * PL-12, retiros abiertos en «Sueldos pagados y por pagar»: el efectivo repartido y sin entregar no es salario pagado, la
 * sección no se suma, con alcance parcial no muestra el monto, y el aviso de la contingencia sale con el plazo de la empresa.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { haceDias } from './soporte/escenario-de-documentos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  fijarTopeDeRetiros,
  fijarVariableDePlanilla,
  planillaAprobada,
} from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba de reportes de retiros';
const RUTA = '/api/planilla/reportes';
const PLAZO = 'planilla.retiros.dias_para_aviso';
// Las planillas son de marzo de 2026: sin `desde`, el reporte solo trae el año en curso (y admite hasta 366 días).
const SUELDOS = `${RUTA}/sueldos-pagados-y-por-pagar?desde=${haceDias(365)}`;

let cuenta: CuentaDePrueba;
let conPagos: ClienteApi;
let sinPagos: ClienteApi;
let sinGrupos: ClienteApi;
let netoEntregado: string;
let netoSinEntregar: string;
let retiroId: string;

const quetzales = (centavos: number) => (centavos / 100).toFixed(2);
const verReportes = ['planilla.montos.ver', 'planilla.reportes.ver'];

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reportes de retiros',
    usuario: 'propietarioreportesret',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  const escenario = await prepararPlanilla(cuenta);
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Retiros reporte',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  const usuario = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'Reporte retiros', permisos });
  conPagos = await usuario('Con pagos', [...PERMISOS_DE_PAGOS, ...verReportes, 'planilla.pagos.ver']);
  sinPagos = await usuario('Sin pagos', [...PERMISOS_DE_PAGOS, ...verReportes]);
  sinGrupos = await usuario('Sin grupos', [
    ...PERMISOS_DE_PAGOS.filter((permiso) => permiso !== 'planilla.grupos-de-pago.ver-todos'),
    'planilla.grupos-de-pago.ver',
    ...verReportes,
    'planilla.pagos.ver',
  ]);
  const primera = await planillaAprobada(cuenta, { escenario, semana: 0, aprobador });
  const segunda = await planillaAprobada(cuenta, { escenario, semana: 1, aprobador });
  const { chequeraId } = await cuentaConChequera(cuenta.propietario, 'Retiros del reporte', '50000.00');
  const custodio = (await operadorDeLaCuenta(cuenta)).usuarioId;
  const retiro = await cuenta.propietario.post(RUTA_DE_RETIROS, {
    forma: 'cheque',
    chequeraId,
    monto: '3000.00',
    custodioUsuarioId: custodio,
  });
  retiroId = retiro.cuerpo.id;
  const reparto = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiroId}/repartir`, {
    reciboIds: [primera.reciboId, segunda.reciboId],
  });
  expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
  const entrega = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${reparto.cuerpo.id}/entregas`, {
    entregas: [{ reciboId: primera.reciboId, constancia: 'huella' }],
  });
  expect(entrega.estado, JSON.stringify(entrega.cuerpo)).toBe(200);
  netoEntregado = quetzales(primera.netoCentavos);
  netoSinEntregar = quetzales(segunda.netoCentavos);
  await comoPropietario(
    `set session_replication_role = replica; update planilla.retiros_de_efectivo set fecha = (now() at time zone 'America/Guatemala')::date - 5 where id = '${retiroId}'`,
    [],
  );
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

const avisos = async (cliente: ClienteApi) =>
  ((await cliente.get(`${RUTA}/contingencia-laboral`)).cuerpo.filas as Array<{ aviso: string }>)
    .map(({ aviso }) => aviso)
    .filter((aviso) => aviso === 'salario_retirado_sin_entregar');

describe('retiros abiertos en «Sueldos pagados y por pagar»', () => {
  it('lo entregado con constancia es lo único pagado; lo repartido sin entregar va como pendiente de entrega', async () => {
    const { cuerpo } = await conPagos.get(SUELDOS);
    const fila = (forma: string) => cuerpo.filas.find((f: { forma: string }) => f.forma === forma);

    expect(fila('Efectivo de un retiro').monto).toBe(netoEntregado);
    expect(fila('Por pagar: pendiente de entrega (en custodia)').monto).toBe(netoSinEntregar);
    expect(cuerpo.notas.join(' ')).toContain('no es salario pagado');
  });

  it('la sección de retiros cuadra, resalta el que pasó el plazo y no se suma a los totales', async () => {
    const { cuerpo } = await conPagos.get(SUELDOS);
    const [seccion] = cuerpo.secciones;
    const [retiro] = seccion.filas;

    expect(seccion.clave).toBe('retiros-abiertos');
    expect(seccion.notas.join(' ')).toContain(
      'El efectivo en custodia no es salario pagado; concílielo con un arqueo.',
    );
    expect(retiro).toMatchObject({ monto: '3000.00', entregado: netoEntregado, sinEntregar: netoSinEntregar, dias: 5 });
    expect(retiro.estado).toContain('Pasó el plazo');
    const suma = [retiro.entregado, retiro.sinEntregar, retiro.sinRepartir].reduce(
      (t, v) => t + Math.round(Number(v) * 100),
      0,
    );
    expect(suma).toBe(300000);
    expect(cuerpo.totales.monto).toBe(quetzales(Math.round((Number(netoEntregado) + Number(netoSinEntregar)) * 100)));
  });

  it('sin ver pagos no hay sección ni aviso de la contingencia; con ver pagos sale el aviso sin cifras', async () => {
    const { cuerpo } = await sinPagos.get(SUELDOS);

    expect(cuerpo.secciones).toEqual([]);
    expect(await avisos(sinPagos)).toEqual([]);
    expect(await avisos(conPagos)).toEqual(['salario_retirado_sin_entregar']);
  });

  it('con alcance parcial solo muestra lo repartido a lo que ve, sin el monto ni lo que falta repartir', async () => {
    const { cuerpo } = await sinGrupos.get(SUELDOS);
    const [retiro] = cuerpo.secciones[0].filas;

    expect(retiro).toMatchObject({ monto: null, sinRepartir: null, repartido: '0.00', entregado: '0.00' });
    expect(cuerpo.secciones[0].notas.join(' ')).toContain('Parcial');
  });

  it('el plazo es de la empresa: con 10 días el retiro de 5 ya no se resalta ni se avisa', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: PLAZO, valor: 10 });
    const { cuerpo } = await conPagos.get(SUELDOS);

    expect(cuerpo.secciones[0].filas[0].estado).toBe('');
    expect(await avisos(conPagos)).toEqual([]);
  });

  it('el plazo acepta de 1 a 15 días', async () => {
    const fuera = await entorno.soporte.put(`/api/configuracion/${PLAZO}`, {
      nivel: 'empresa',
      valor: 16,
      motivo: 'Prueba',
    });

    expect(fuera.estado).toBe(400);
  });
});
