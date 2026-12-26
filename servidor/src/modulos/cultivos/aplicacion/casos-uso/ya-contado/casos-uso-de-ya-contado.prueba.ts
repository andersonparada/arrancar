import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { LineaNoAsignable, RequiereLibroDeCompras } from '../../../dominio/errores-de-asignaciones.js';
import {
  CicloSinSaldoInicialDondeContar,
  CompraYaContadaYaDeshecha,
  YaContadoFueraDePlazo,
  YaContadoSinConfirmar,
} from '../../../dominio/errores-de-ya-contado.js';
import { AsignacionesEnMemoria, OrigenesEnMemoria, lineaDePrueba } from '../../../pruebas/dobles-de-asignaciones.js';
import { FechaDeInicioContableFija, cicloDeAsignaciones } from '../../../pruebas/dobles-de-aviso-de-inicio.soporte.js';
import { AuxiliarConFilas } from '../../../pruebas/auxiliar-con-filas.js';
import { CiclosEnMemoria, FechaDeInicioFija } from '../../../pruebas/dobles-de-labores.js';
import { ComprasYaContadasEnMemoria } from '../../../pruebas/dobles-de-ya-contado.js';
import type { VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import { FilasDelSaldoInicial } from '../carga-inicial/filas-del-saldo-inicial.js';
import type { DependenciasDeYaContado } from './dependencias-de-ya-contado.js';
import { DeshacerCompraYaContada } from './deshacer-compra-ya-contada.js';
import { MarcarCompraYaContada } from './marcar-compra-ya-contada.js';

const operador = operadorDePrueba();
const TODO: VistaDeAsignaciones = { verCostos: true, libro: 'permitido', bancos: 'permitido', contratos: 'permitido' };
const LINEA = lineaDePrueba({ fecha: '2026-12-20', costoCentavos: 80_000 });

let ciclo: Ciclo;
let marcas: ComprasYaContadasEnMemoria;
let auxiliar: AuxiliarConFilas;
let auditoria: AuditoriaEnMemoria;
let publicador: PublicadorEventosEnMemoria;
let dependencias: DependenciasDeYaContado;

beforeEach(async () => {
  ciclo = cicloDeAsignaciones(operador.empresaId);
  marcas = new ComprasYaContadasEnMemoria();
  auxiliar = new AuxiliarConFilas();
  auditoria = new AuditoriaEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2027-01-20' },
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    auxiliar,
    origenes: new OrigenesEnMemoria([LINEA], new AsignacionesEnMemoria()),
    repositorio: marcas,
    consultas: marcas,
    configuracion: { alPasarDelSaldo: async () => 'avisar', meses: async () => 3 },
    referencias: { nombreDeRubro: async () => 'Fletes' },
    cargaInicial: { obtener: async () => ({ fechaDeInicio: '2027-01-01', cerrada: false }) },
    fechaDeInicio: new FechaDeInicioFija('2027-01-01'),
    fechaDeInicioContable: new FechaDeInicioContableFija('2027-01-01'),
    mesesContables: { primerDiaAbierto: async () => null },
  };
});

const conSaldo = (montoCentavos = 2_500_000) =>
  new FilasDelSaldoInicial(auxiliar).agregar(ciclo, {
    fechaDeCorte: '2026-12-31',
    renglones: [{ rubroId: 'fletes', montoCentavos }],
  });

const marcar = (cambios: { monto?: string; confirmarMayorQueElSaldo?: boolean } = {}, vista = TODO) =>
  new MarcarCompraYaContada(dependencias).ejecutar(operador, {
    vista,
    solicitud: {
      lineaId: LINEA.id,
      cicloId: ciclo.id.valor,
      monto: '800.00',
      confirmarMayorQueElSaldo: false,
      ...cambios,
    },
  });

describe('MarcarCompraYaContada', () => {
  it('guarda la marca y la anuncia sin sumar nada al auxiliar del ciclo', async () => {
    await conSaldo();
    const filas = auxiliar.filas.length;

    const marca = await marcar();

    expect(marca).toMatchObject({ monto: '800.00', estado: 'vigente', avisos: [] });
    expect(auxiliar.filas).toHaveLength(filas);
    expect(publicador.nombres()).toEqual(['cultivos.compra_ya_contada']);
  });

  it('exige costos, el Libro de compras y un ciclo con saldo inicial', async () => {
    await expect(marcar({}, { ...TODO, verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    await expect(marcar({}, { ...TODO, libro: 'modulo_apagado' })).rejects.toBeInstanceOf(RequiereLibroDeCompras);
    await expect(marcar()).rejects.toBeInstanceOf(CicloSinSaldoInicialDondeContar);
  });

  it('rechaza una línea no asignable y una compra fuera del plazo', async () => {
    await conSaldo();
    dependencias.origenes = new OrigenesEnMemoria(
      [{ ...LINEA, noAsignableMotivo: 'Ya entró a la bodega' }],
      new AsignacionesEnMemoria(),
    );
    await expect(marcar()).rejects.toBeInstanceOf(LineaNoAsignable);
    dependencias.origenes = new OrigenesEnMemoria([{ ...LINEA, fecha: '2027-04-01' }], new AsignacionesEnMemoria());
    await expect(marcar()).rejects.toBeInstanceOf(YaContadoFueraDePlazo);
  });

  it('pasar de lo ya gastado pide confirmación', async () => {
    await conSaldo(50_000);

    await expect(marcar()).rejects.toBeInstanceOf(YaContadoSinConfirmar);
    const marca = await marcar({ confirmarMayorQueElSaldo: true });

    expect(marca.avisos.map(({ codigo }) => codigo)).toEqual(['ya_contado_pasa_del_saldo_inicial']);
  });

  it('avisa cuando la contabilidad empezó después y no habrá partida', async () => {
    await conSaldo();
    dependencias.fechaDeInicioContable = new FechaDeInicioContableFija('2027-03-01');

    expect((await marcar()).avisos.map(({ codigo }) => codigo)).toEqual(['ya_contado_sin_partida']);
  });
});

describe('DeshacerCompraYaContada', () => {
  it('anula con la fecha de hoy, anuncia la contraria y la deja en la auditoría una sola vez', async () => {
    await conSaldo();
    const { id } = await marcar();
    const deshacer = () =>
      new DeshacerCompraYaContada(dependencias).ejecutar(operador, {
        id,
        motivo: 'No estaba contada',
        vista: TODO,
      });

    expect(await deshacer()).toMatchObject({ estado: 'anulada', fechaDeAnulacion: '2027-01-20' });

    expect(auditoria.entradas).toMatchObject([{ recurso: 'cultivos.compras-ya-contadas', accion: 'anular' }]);
    expect(publicador.nombres().at(-1)).toBe('cultivos.compra_ya_contada_anulada');
    await expect(deshacer()).rejects.toBeInstanceOf(CompraYaContadaYaDeshecha);
  });

  it('sin el Libro de compras no devuelve el documento ni el proveedor, ni los deja en la auditoría', async () => {
    await conSaldo();
    const marca = await marcar();
    expect(marca.proveedorNombre).toBeTruthy();
    const vista = { ...TODO, libro: 'sin_permiso' as const };

    const deshecha = await new DeshacerCompraYaContada(dependencias).ejecutar(operador, {
      id: marca.id,
      motivo: 'No estaba contada',
      vista,
    });

    expect(deshecha).toMatchObject({ documentoDeCompraId: null, documento: null, proveedorNombre: null });
    expect(auditoria.entradas[0]!.anterior).toMatchObject({ documento: null, proveedorNombre: null });
  });
});
