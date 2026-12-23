/**
 * Prueba de integración: el candado de contabilizar de la empresa. Quien lo tiene hace esperar a la otra transacción
 * (un reproceso y una operación en línea toman períodos y correlativo en un solo orden); otra empresa no espera.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../../configuracion.js';
import { bd, grupoConexiones } from '../../../core/base-datos/conexion.js';
import { migrarModulos } from '../../../core/base-datos/migrador.js';
import { bdPropietario } from '../../../core/base-datos/sembrado-de-prueba.soporte.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../../../core/compartido/infraestructura/dependencias-compartidas.js';
import { cuentas as cuentasDeSuscriptor } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { definicionesModulos } from '../../../indice.js';
import { CorrelativosPostgres } from '../../../core/compartido/infraestructura/correlativos-postgres.js';
import { ContabilizadorDePartida } from '../../aplicacion/casos-uso/partidas/contabilizador-de-partida.js';
import { inicios } from './inicios.tablas.js';
import { periodoDeFecha } from '../../dominio/periodo.js';
import { RepositorioPeriodosDrizzle } from './repositorio-periodos.drizzle.js';
import { RepositorioDeHechosDrizzle } from './repositorio-de-hechos.drizzle.js';
import { RepositorioIniciosDrizzle } from './repositorio-inicios.drizzle.js';
import { vaciarTablas } from '../../../core/base-datos/vaciar-tablas.soporte.js';

let operador: Operador;
let otraEmpresa: Operador;

const espera = (milisegundos: number) => new Promise((resolver) => setTimeout(resolver, milisegundos));

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  const propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
  await vaciarTablas(propietario, ['core.cuentas', 'core.usuarios']);
  await propietario.end();
  const [suscriptor] = await bd.insert(cuentasDeSuscriptor).values({ nombre: 'Cuenta H' }).returning();
  const [usuario] = await bd
    .insert(usuarios)
    .values({ usuario: 'hechosconcurrente', nombres: 'Hechos', hashContrasena: 'x' })
    .returning();
  const [primera, segunda] = await bdPropietario
    .insert(empresas)
    .values([
      { cuentaId: suscriptor!.id, nombre: 'Empresa H1' },
      { cuentaId: suscriptor!.id, nombre: 'Empresa H2' },
    ])
    .returning();
  const base = { cuentaId: suscriptor!.id, usuarioId: usuario!.id, esSuperacceso: false };
  operador = { ...base, empresaId: primera!.id };
  otraEmpresa = { ...base, empresaId: segunda!.id };
  await bdPropietario
    .insert(inicios)
    .values({ empresaId: primera!.id, fecha: '2026-07-01', caso: 'posterior', mascara: '9.99.99.99' });
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('candado de contabilizar de la empresa', () => {
  const tomarlo = (quien: Operador, datos: { hasta: Promise<void>; avisos: string[]; nombre: string }) =>
    dependenciasCompartidas().unidadDeTrabajo.ejecutar(quien, async () => {
      await new RepositorioDeHechosDrizzle().bloquearContabilizacion();
      datos.avisos.push(datos.nombre);
      await datos.hasta;
    });

  it('la segunda transacción de la misma empresa espera a que la primera termine', async () => {
    const avisos: string[] = [];
    let soltar!: () => void;
    const puerta = new Promise<void>((resolver) => (soltar = resolver));
    const primera = tomarlo(operador, { hasta: puerta, avisos, nombre: 'primera' });
    await espera(300);
    const segunda = tomarlo(operador, { hasta: Promise.resolve(), avisos, nombre: 'segunda' });
    await espera(500);
    expect(avisos).toEqual(['primera']);

    soltar();
    await Promise.all([primera, segunda]);

    expect(avisos).toEqual(['primera', 'segunda']);
  });

  it('otra empresa no espera', async () => {
    const avisos: string[] = [];
    let soltar!: () => void;
    const puerta = new Promise<void>((resolver) => (soltar = resolver));
    const primera = tomarlo(operador, { hasta: puerta, avisos, nombre: 'primera' });
    await espera(300);

    await tomarlo(otraEmpresa, { hasta: Promise.resolve(), avisos, nombre: 'otra' });

    expect(avisos).toEqual(['primera', 'otra']);
    soltar();
    await primera;
  });
});

describe('orden de candados: candado de contabilizar y luego el inicio', () => {
  it('quien contabiliza y quien cambia el inicio no se esperan en cruz (sin interbloqueo)', async () => {
    const avisos: string[] = [];
    let soltar!: () => void;
    const puerta = new Promise<void>((resolver) => (soltar = resolver));
    const unidad = dependenciasCompartidas().unidadDeTrabajo;
    const cambiaElInicio = unidad.ejecutar(operador, async () => {
      await new RepositorioIniciosDrizzle().obtener('exclusivo');
      avisos.push('inicio');
      await puerta;
      await new RepositorioDeHechosDrizzle().bloquearContabilizacion();
    });
    await espera(300);
    const contabiliza = unidad.ejecutar(operador, async () => {
      await new RepositorioDeHechosDrizzle().bloquearContabilizacion();
      await new RepositorioIniciosDrizzle().obtener('compartido');
      avisos.push('contabiliza');
    });
    await espera(500);
    expect(avisos).toEqual(['inicio']);

    soltar();
    await Promise.all([cambiaElInicio, contabiliza]);

    expect(avisos).toEqual(['inicio', 'contabiliza']);
  });
});

describe('reproceso contra contabilización a mano (CT-4, sin interbloqueo)', () => {
  const periodos = new RepositorioPeriodosDrizzle();
  const correlativos = new CorrelativosPostgres({ aplica: async () => true });
  const contabilizador = new ContabilizadorDePartida({
    inicios: new RepositorioIniciosDrizzle(),
    periodos,
    correlativos,
  } as never);

  it('el reproceso (octubre y luego noviembre) y una partida a mano de noviembre terminan los dos', async () => {
    const unidad = dependenciasCompartidas().unidadDeTrabajo;
    let avisarCorrelativo!: () => void;
    const tomoElCorrelativo = new Promise<void>((resolver) => (avisarCorrelativo = resolver));
    const reproceso = unidad.ejecutar(operador, async () => {
      await new RepositorioDeHechosDrizzle().bloquearContabilizacion();
      await periodos.bloquearParaEscribir(periodoDeFecha('2026-10-15', false));
      await correlativos.siguiente('contabilidad.partidas', '2026-10-15');
      avisarCorrelativo();
      await espera(600);
      await periodos.bloquearParaEscribir(periodoDeFecha('2026-11-15', false));
      await correlativos.siguiente('contabilidad.partidas', '2026-11-15');
    });
    await tomoElCorrelativo;
    const aMano = unidad.ejecutar(operador, async () => {
      await contabilizador.bloquear();
      await new RepositorioIniciosDrizzle().obtener('compartido');
      await periodos.bloquearParaEscribir(periodoDeFecha('2026-11-15', false));
      await correlativos.siguiente('contabilidad.partidas', '2026-11-20');
    });

    await expect(Promise.all([reproceso, aMano])).resolves.toBeDefined();
  });
});
