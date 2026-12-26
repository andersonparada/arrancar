/**
 * A pedido, fuera de la suite común (punto 14): `DEMO_COMPLETA=1 npm run probar:cola -w servidor --
 * src/demo/hoja/carga-completa.prueba.ts`. La hoja trae todas sus cifras, y las de «después» son las que quedan al
 * hacer en vivo lo que dice el guion.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../modulos/core/compartido/dominio/fecha-local.js';
import { CREDENCIALES_SOPORTE } from '../../pruebas-api/soporte/base-datos-de-prueba.js';
import { usarEntornoApi } from '../../pruebas-api/soporte/entorno-api.js';
import { calendarioDeLaDemo } from '../calendario.js';
import { cargarDemo } from '../carga.js';
import type { ClienteDeDemo, SesionesDeDemo } from '../cliente.js';
import { DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import { DUENA_DE_LA_FINCA } from '../finca/datos.js';
import { Diferencias, sumar } from '../comparar.js';
import { cargarInstalacionDeLaDemo } from '../instalacion.soporte.js';
import * as leer from '../lecturas.js';
import { empresasDeLaOficina } from '../oficina/cargar.js';
import { patrimonioAl } from '../oficina/comprobar-contabilidad.js';
import { CONTADORA, EMPRESA_A } from '../oficina/datos.js';
import { activar } from '../oficina/empresa.js';
import { CIFRAS_DE_LA_FINCA, CIFRAS_DE_LA_OFICINA, CIFRAS_DEL_COMERCIO } from './cifras-de-la-hoja.soporte.js';
import { costoDeT1 } from './finca-cifras.js';
import { anotarElDiaDeLaFinca, hacerElGuionDelComercio, registrarElDelArrendante } from './guion-en-vivo.soporte.js';
import { pagarEnEfectivo, PLANILLAS } from './retiro-en-vivo.soporte.js';
import { armarHoja } from './hoja.js';
import { subidaDeT1 } from './subida-de-t1.js';

const entorno = usarEntornoApi();
const calendario = calendarioDeLaDemo('2026-12-21', '2026-12-21');
/** Lo que se hace en vivo lleva la fecha de hoy, como en la reunión. */
const hoy = fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);

describe.skipIf(!process.env['DEMO_COMPLETA'])('la hoja de la reunión con la demo cargada', () => {
  let sesiones: SesionesDeDemo;
  let hoja: string;

  beforeAll(async () => {
    cargarInstalacionDeLaDemo();
    const credenciales = { soporte: CREDENCIALES_SOPORTE, contrasena: 'contrasena-de-la-demo' };
    sesiones = await cargarDemo(entorno.app, credenciales, calendario);
    hoja = await armarHoja(sesiones, calendario);
  }, 600_000);

  it('trae todas las cifras de los tres guiones, sin contraseñas ni ceros inventados', () => {
    for (const cifra of [...CIFRAS_DE_LA_FINCA, ...CIFRAS_DEL_COMERCIO, ...CIFRAS_DE_LA_OFICINA]) {
      expect(hoja).toContain(cifra);
    }
    for (const usuario of ['`fincacaporal`', '`tiendacajera`', '`oficinaauxiliar`', '`oficinaayudante`']) {
      expect(hoja).toContain(usuario);
    }
    expect(hoja).not.toContain('contrasena-de-la-demo');
    expect(hoja).not.toContain('sin dato');
  });

  const cierres = async (dueno: ClienteDeDemo) =>
    dueno.get<{ secciones: { filas: Record<string, string>[] }[] }>(
      `/api/cuentas-por-cobrar/reportes/cierres-de-caja?desde=${hoy}&hasta=${hoy}`,
    );

  it('al guardar en vivo el día de la cuadrilla, T-1 sube lo que dice la hoja', async () => {
    const duena = await sesiones.de(DUENA_DE_LA_FINCA);
    const antes = await costoDeT1(duena);
    await anotarElDiaDeLaFinca(sesiones, calendario.dia);
    const despues = await costoDeT1(duena);
    // Calculado a mano: 37,818.10 de compras, repartos y jornales, más 111,236.68 de las ocho planillas aprobadas.
    expect(antes).toMatchObject({ registrado: 14_905_478, estimado: 1_500_153, total: 16_405_631 });
    const sube = subidaDeT1({ porDia: 7, porHora: 1 }, calendario.dia, antes.pendiente);
    expect(despues.estimado! - antes.estimado!).toBe(sube);
    expect(despues.total! - antes.total!).toBe(despues.estimado! - antes.estimado!);
    expect(despues.registrado).toBe(antes.registrado);
  }, 60_000);

  it('la semana que se aprueba en vivo pasa de estimada a registrada en T-1, y se paga con «Retirar efectivo»', async () => {
    const duena = await sesiones.de(DUENA_DE_LA_FINCA);
    const planillas = await duena.get<{ id: string; estado: string; totalNeto: string }[]>(PLANILLAS);
    const semana = planillas.find(({ estado }) => estado === 'calculada')!;
    await duena.post(`${PLANILLAS}/${semana.id}/aprobar`, {
      motivoDiasSinAnotar: 'Semana de ejemplo: no se anotaron todos los días',
    });
    // Los 14,014.14 de T-1 en esa semana; de lo estimado queda solo el día guardado hoy.
    expect(await costoDeT1(duena)).toMatchObject({ registrado: 16_306_892, estimado: 176_489 });
    await expect(pagarEnEfectivo(duena, { planillaId: semana.id, monto: semana.totalNeto, fecha: hoy })).resolves.toBe(
      'pagada',
    );
  }, 60_000);

  it('al hacer en vivo lo del comercio quedan las cifras de «después»', async () => {
    await hacerElGuionDelComercio(sesiones, hoy);
    const dueno = await sesiones.de(DUENO_DEL_COMERCIO);
    const { antiguedad } = await leer.porCobrar(dueno, hoy);
    expect(sumar(antiguedad)).toBe(2_356_000);
    expect(aCentavos(await leer.porPagar(dueno, hoy))).toBe(80_640);
    expect(sumar(await leer.saldoEnLibros(dueno, hoy))).toBe(2_441_388);
    const existencias = await leer.existencias(dueno, hoy);
    const total = existencias.find(({ celdas }) => celdas.articulo === 'Total general');
    expect(aCentavos(total!.celdas.valor)).toBe(1_843_400);
    const ventas = await leer.reporteDeVentas(dueno, `ventas-por-producto?desde=2026-08-01&hasta=${hoy}`);
    const margenes = ventas.secciones[0]!.filas.map((fila) => [fila['producto'], fila['margen']]);
    expect(margenes).toContainEqual(['Cemento (saco)', '8487.82']);
    expect(margenes).toContainEqual(['Foco', '1879.04']);
    const [turnos] = (await cierres(dueno)).secciones;
    expect(turnos!.filas).toMatchObject([{ esperado: '456.00', contado: '455.00', diferencia: '-1.00' }]);
  }, 120_000);

  it('al registrar el documento del arrendante, el patrimonio de hoy baja lo que dice la hoja', async () => {
    const contadora = await sesiones.de(CONTADORA);
    await activar(contadora, (await empresasDeLaOficina(contadora)).get(EMPRESA_A.nombre)!.id);
    const control = { cliente: contadora, diferencias: new Diferencias('prueba') };
    const antes = await patrimonioAl(control, hoy);
    const corte = await patrimonioAl(control, '2026-11-30');
    const terceros = await contadora.get<{ nombreMostrar: string; tipo: string }[]>('/api/terceros?papel=proveedor');
    const arrendante = terceros.find(({ tipo }) => tipo === 'individual')!;
    await registrarElDelArrendante(contadora, arrendante.nombreMostrar);
    expect(await patrimonioAl(control, hoy)).toBe(antes - 300_000);
    expect(await patrimonioAl(control, '2026-11-30')).toBe(corte);
  }, 60_000);
});
