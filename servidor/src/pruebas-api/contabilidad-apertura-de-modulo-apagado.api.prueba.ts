/**
 * CT-ORI-f, P-4: la apertura no se cancela con un módulo apagado que tiene saldos en ella, y se avisa cuando uno apagado
 * se quedaría fuera al armarla. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { tomarCandadoExclusivoDeModulos } from '../modulos/core/cuentas/infraestructura/persistencia/candado-de-modulos.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { transaccionEnCurso } from '../modulos/core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import {
  aperturasDeModulos,
  crearCuentasDeApertura,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
} from './soporte/escenario-de-apertura-api.js';
import { enlazarRol } from './soporte/escenario-de-hechos-api.js';
import * as carga from './soporte/escenario-de-carga-y-modulos.js';
import { operadorDe } from './soporte/orden-de-activos-de-origen.js';

const PAGAR = 'cuentas-por-pagar';
const UNO =
  'La apertura de la contabilidad incluye saldos de Cuentas por pagar, que está apagado. Si continúa, esos saldos se ' +
  'perderían. Pida a soporte que lo active. Después vuelva a intentarlo. Cuando la apertura quede armada otra vez, el ' +
  'módulo se puede apagar de nuevo.';
const PERDIDA =
  'el módulo está apagado y su apertura se canceló. No se volverá a armar y sus saldos no quedarán en la ' +
  'contabilidad. Si siguen vigentes, pida a soporte que lo active antes de ';
const entorno = usarEntornoApi();
let e: carga.EmpresaConApertura;

const vigentes = async () =>
  (await aperturasDeModulos(e))
    .filter(({ estado }) => estado === 'contabilizada')
    .map(({ origenModulo }) => origenModulo)
    .sort();
const posterior = () => iniciarContabilidadDeApertura(e, { caso: 'posterior', fecha: '2026-07-01' });
const rechazo = (accion: () => Promise<{ estado: number; cuerpo: any }>) =>
  carga.rechazada(e, 'apertura_de_modulo_apagado', accion);

function compuerta() {
  let abrir!: () => void;
  const abierta = new Promise<void>((resolver) => (abrir = resolver));
  return { abrir, abierta };
}

/** Retiene el candado exclusivo de los módulos de la cuenta, como quien apaga uno, hasta que se abra `soltar`. */
async function retenerLosModulos() {
  const operador = await operadorDe(e.escenario.cuenta);
  const tomado = compuerta();
  const soltar = compuerta();
  const transaccion = dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, async () => {
    await tomarCandadoExclusivoDeModulos(transaccionEnCurso(), operador.cuentaId);
    tomado.abrir();
    await soltar.abierta;
  });
  await Promise.race([tomado.abierta, transaccion]);
  return { soltar: soltar.abrir, transaccion };
}

async function enEspera(): Promise<number> {
  const [fila] = await comoPropietario<{ n: number }>(
    `select count(*)::int as n from pg_locks l join pg_database d on d.oid = l.database
      where d.datname = current_database() and l.locktype = 'advisory' and not l.granted`,
    [],
  );
  return fila!.n;
}

beforeAll(async () => {
  e = await carga.empresaConApertura(entorno, 'ctmoduloapagado');
});

describe('con un módulo de la apertura apagado', () => {
  it('no se reabre la carga ni se cambia la fecha o el caso del inicio, y lo nombra', async () => {
    await carga.apagar(entorno, e, PAGAR);

    expect(await rechazo(() => carga.reabrir(e))).toBe(UNO);
    expect(await rechazo(posterior)).toBe(UNO);
  });

  it('cambiar solo los firmantes se permite', async () => {
    carga.esperar(await iniciarContabilidadDeApertura(e, { firmaRepresentante: 'Ana López' }));
  });

  it('con dos apagados nombra los dos', async () => {
    await carga.apagar(entorno, e, 'bancos');

    const mensaje = await rechazo(() => carga.reabrir(e));

    expect(mensaje).toContain('Bancos');
    expect(mensaje).toContain('Cuentas por pagar, que están apagados');
    expect(mensaje).toContain('Pida a soporte que los active.');
    expect(mensaje).toContain('Cuando la apertura quede armada otra vez, esos módulos se pueden apagar de nuevo.');
    await carga.encender(entorno, e, 'bancos');
    await carga.encender(entorno, e, PAGAR);
  });

  it('con los módulos activos se reabre y su apertura vuelve por el mismo monto', async () => {
    carga.esperar(await carga.reabrir(e));
    carga.esperar(await carga.cerrar(e));

    expect(await vigentes()).toEqual(['bancos', PAGAR]);
    expect(await carga.saldoDe(e, e.cuentas.proveedores)).toBe('-700.00');
  });
});

describe('cancelar mientras otro apaga un módulo', () => {
  it('espera el candado de los módulos', async () => {
    const candado = await retenerLosModulos();
    let terminada = false;
    const reapertura = carga.reabrir(e).then((respuesta) => {
      terminada = true;
      return respuesta;
    });
    try {
      await expect.poll(enEspera, { timeout: 10_000 }).toBeGreaterThan(0);
      expect(terminada).toBe(false);
    } finally {
      candado.soltar();
      await candado.transaccion;
    }

    carga.esperar(await reapertura);
  });
});

describe('un módulo que se apagó con la carga ya reabierta', () => {
  it('la revisión del cierre lo avisa sin su cifra y la carga se cierra', async () => {
    await carga.apagar(entorno, e, PAGAR);

    const revision = await carga.revisionDeLaCarga(e);

    expect(revision.hallazgos).toContainEqual(
      expect.objectContaining({
        codigo: 'apertura_de_modulo_apagado',
        nivel: 'aviso',
        mensaje: `Cuentas por pagar: ${PERDIDA}cerrar la carga; si no, consulte al contador.`,
      }),
    );
    expect(revision.cifras.map(({ clave }: { clave: string }) => clave)).not.toContain(`saldo_de_${PAGAR}`);
    carga.esperar(await carga.cerrar(e));
    expect(await vigentes()).toEqual(['bancos']);
    await carga.encender(entorno, e, PAGAR);
  });

  it('si además se apagó Contabilidad, al activarla la vista previa lo avisa; armada, ya no', async () => {
    carga.esperar(await carga.reabrir(e));
    carga.esperar(await carga.cerrar(e));
    carga.esperar(await carga.reabrir(e));
    await carga.apagar(entorno, e, PAGAR);
    await carga.apagar(entorno, e, 'contabilidad');
    carga.esperar(await carga.cerrar(e));
    await carga.encender(entorno, e, 'contabilidad');

    const deLaPerdida = async () =>
      (await carga.vistaPrevia(e)).modulos.find(({ modulo }: { modulo: string }) => modulo === PAGAR);
    expect(await deLaPerdida()).toEqual({
      modulo: PAGAR,
      nombreDelModulo: 'Cuentas por pagar',
      saldoNeto: '0.00',
      lineas: [],
      pendientes: [`${PERDIDA}armar la apertura; si no, consulte al contador.`],
      desglose: null,
    });
    carga.esperar(await carga.armar(e));

    expect(await deLaPerdida()).toBeUndefined();
    await carga.encender(entorno, e, PAGAR);
  });
});

/** Contabilidad desde julio con la carga cerrada sin saldos, y los enlaces de una compra. */
async function empresaSinSaldos(): Promise<carga.EmpresaConApertura> {
  const empresa = await empresaConModulosDeApertura(entorno, 'ctcompratardia');
  carga.esperar(await carga.cerrar(empresa));
  carga.esperar(await iniciarContabilidadDeApertura(empresa, { caso: 'posterior', fecha: '2026-07-01' }));
  const cuentas = await crearCuentasDeApertura(empresa);
  const { propietario, conceptoId } = { ...empresa, ...empresa.escenario };
  const mayor = { codigo: '2', nombre: 'Gastos', tipo: 'resultados', esDeDetalle: false, naturaleza: 'deudora' };
  carga.esperar(await propietario.post('/api/contabilidad/cuentas', mayor), 201);
  const iva = await crearCuentaDeDetalle(propietario, { codigo: '1.6', nombre: 'IVA crédito fiscal' });
  const gasto = await crearCuentaDeDetalle(propietario, { codigo: '2.1', nombre: 'Medicinas', resultados: true });
  const porPagar = await crearCuentaDeDetalle(propietario, { codigo: '1.7', nombre: 'Retenciones por pagar' });
  for (const [rol, llave, cuentaId] of [
    ['iva_credito_fiscal', null, iva],
    ['gasto_por_concepto', conceptoId, gasto],
    ['retencion_por_pagar', null, porPagar],
  ] as const)
    await enlazarRol(empresa.escenario, { rol, llave, cuentaId });
  // Sin saldos no hay partida: armar deja el inicio con su apertura y lo que se registre después es tardío.
  carga.esperar(await carga.armar(empresa));
  return { ...empresa, cuentas };
}

describe('una compra registrada tarde', () => {
  it('nombra el módulo de destino aunque Libro de compras siga activo; activo, se rearma', async () => {
    e = await empresaSinSaldos();
    await new DocumentosPorPagarDePrueba(e.escenario, '2026-05-10').registrar();
    const comprado = await carga.saldoDe(e, e.cuentas.proveedores);
    expect(comprado).not.toBe('0.00');
    await carga.apagar(entorno, e, PAGAR);

    expect(await rechazo(() => carga.reabrir(e))).toBe(UNO);
    await carga.encender(entorno, e, PAGAR);
    carga.esperar(await carga.reabrir(e));
    carga.esperar(await carga.cerrar(e));

    expect(await vigentes()).toContain(PAGAR);
    expect(await carga.saldoDe(e, e.cuentas.proveedores)).toBe(comprado);
  });
});
