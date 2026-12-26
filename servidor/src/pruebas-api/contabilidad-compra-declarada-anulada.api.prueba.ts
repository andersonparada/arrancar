/**
 * CT-ORI-s y t: anular una compra de un mes anterior, declarada o no. El mayor conserva el IVA que ya se presentó y las
 * Cuadraturas no quedan con nada sin explicar. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, revisar } from './soporte/escenario-de-cierre-mensual.js';
import {
  configurarEmpresa,
  HOY,
  haceDias,
  nitValido,
  primerDiaDelMes,
  registrarProveedor,
  RUTA_DOCUMENTOS,
} from './soporte/escenario-de-documentos.js';
import { enlazarRol, prepararEscenarioDeHechos, type EscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';
import { apagarElBloqueo, declarar, diaDe, encenderElBloqueo, reabrir } from './soporte/escenario-de-periodos.js';

const entorno = usarEntornoApi();
const M = primerDiaDelMes(-2);
const FIN_DE_M = haceDias(1, primerDiaDelMes(-1));
let escenario: EscenarioDeHechos;
let documentos: DocumentosPorPagarDePrueba;
let rectificar: string;

const propietario = () => escenario.cuenta.propietario;

function exigir<T>(respuesta: { estado: number; cuerpo: T }, estado = 200): T {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
}

const comprar = (cambios: Record<string, unknown> = {}) =>
  documentos.registrar({
    fechaRecepcion: diaDe(M),
    lineas: [{ conceptoId: escenario.conceptoId, total: '11200.00' }],
    ...cambios,
  });

const anular = async (documentoId: string, causa = 'error_de_captura') =>
  exigir(await propietario().post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, { causa, motivo: 'Prueba' })) as {
    avisos: string[];
  };

const declararM = async () => exigir(await declarar(propietario(), M));

/** Lo que cada cuenta recibió en las partidas vigentes del documento (Debe menos Haber), por nombre; sin las de cero. */
async function netoDelDocumento(documentoId: string) {
  const filas = await comoPropietario<{ nombre: string; neto: string }>(
    `select c.nombre, sum(l.debe - l.haber)::text as neto from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
       join contabilidad.cuentas c on c.id = l.cuenta_id
      where p.origen_documento_id = $1 and p.estado = 'contabilizada' group by c.nombre`,
    [documentoId],
  );
  return Object.fromEntries(filas.filter(({ neto }) => Number(neto) !== 0).map((f) => [f.nombre, Number(f.neto)]));
}

/** Las líneas de la reversa del documento: `[cuenta, debe, haber]`. */
async function reversaDe(documentoId: string) {
  const filas = await comoPropietario<{ nombre: string; debe: string; haber: string }>(
    `select c.nombre, l.debe::text, l.haber::text from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
       join contabilidad.cuentas c on c.id = l.cuenta_id
      where p.origen_documento_id = $1 and p.reversa_de_id is not null order by l.numero`,
    [documentoId],
  );
  return filas.map(({ nombre, debe, haber }) => [nombre, Number(debe), Number(haber)]);
}

const estados = async (documentoId: string) =>
  (
    await comoPropietario<{ estado: string }>(
      'select estado from contabilidad.partidas where origen_documento_id = $1 order by numero',
      [documentoId],
    )
  ).map(({ estado }) => estado);

interface Comparada {
  cuenta: string;
  auxiliares: string;
  mayor: string;
  conciliatorias: string;
  sinExplicar: string;
}

/** Proveedores al corte; ninguna cuenta comparada puede quedar con algo sin explicar. */
async function proveedores(corte: string) {
  const respuesta = await propietario().get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`);
  const { comparadas } = exigir(respuesta) as { comparadas: Comparada[] };
  expect(comparadas.map(({ sinExplicar }) => Number(sinExplicar))).toEqual(comparadas.map(() => 0));
  const fila = comparadas.find(({ cuenta }) => cuenta === '1.1 Proveedores')!;
  return [Number(fila.auxiliares), Number(fila.mayor), Number(fila.conciliatorias)];
}

/** Lo que cambió Proveedores (auxiliar, mayor, conciliatorias) en los dos cortes al hacer algo. */
async function cambioEnProveedores(hacer: () => Promise<unknown>) {
  const antes = [await proveedores(FIN_DE_M), await proveedores(HOY)];
  await hacer();
  const despues = [await proveedores(FIN_DE_M), await proveedores(HOY)];
  return despues.map((fila, corte) => fila.map((valor, columna) => valor - antes[corte]![columna]!));
}

const regenerarM = () =>
  propietario().post(`/api/contabilidad/periodos/${M.slice(0, 4)}/${Number(M.slice(5, 7))}/regenerar`, {});

const REVERSA = [
  ['Gasto de medicinas', 0, 10000],
  ['IVA por rectificar', 0, 1200],
  ['Proveedores', 11200, 0],
];
const QUEDA_POR_RECTIFICAR = { 'IVA crédito fiscal': 1200, 'IVA por rectificar': -1200 };

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'compradeclarada');
  documentos = new DocumentosPorPagarDePrueba(escenario, diaDe(M));
  const cuenta = await propietario().post('/api/contabilidad/cuentas', {
    ...{ codigo: '1.4', nombre: 'IVA por rectificar', esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
    ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
  });
  rectificar = (exigir(cuenta, 201) as { id: string }).id;
  await enlazarRol(escenario, { rol: 'iva_por_rectificar', llave: null, cuentaId: rectificar });
});

describe('error de captura de un mes anterior sin declarar', () => {
  it('la partida se anula y lo que el auxiliar aún cuenta en ese mes queda explicado', async () => {
    let documentoId = '';
    const [finDeM, hoy] = await cambioEnProveedores(async () => {
      documentoId = await comprar();
      await anular(documentoId);
    });

    expect(await estados(documentoId)).toEqual(['anulada']);
    expect(finDeM).toEqual([-11200, 0, -11200]);
    expect(hoy).toEqual([0, 0, 0]);
    const hallazgos = (await revisar(propietario(), Number(M.slice(5, 7)), Number(M.slice(0, 4)))).hallazgos;
    expect(hallazgos.map(({ codigo }: { codigo: string }) => codigo)).not.toContain('cuadratura_con_diferencia');
    exigir(await regenerarM());
  });
});

describe('compra de un mes declarado, anulada por error de captura', () => {
  it.each(['con el bloqueo apagado', 'con el bloqueo encendido y el mes reabierto'])(
    '%s: se reversa y el IVA va a rectificar',
    async (como) => {
      let documentoId = '';
      let avisos: string[] = [];
      const [finDeM, hoy] = await cambioEnProveedores(async () => {
        documentoId = await comprar();
        await declararM();
        if (como.includes('encendido')) {
          exigir(await encenderElBloqueo(propietario()));
          exigir(await reabrir(propietario(), M));
          exigir(await apagarElBloqueo(propietario(), 'Fin de la prueba'));
        }
        ({ avisos } = await anular(documentoId));
      });

      expect(await reversaDe(documentoId)).toEqual(REVERSA);
      expect(await netoDelDocumento(documentoId)).toEqual(QUEDA_POR_RECTIFICAR);
      expect(finDeM).toEqual([-11200, -11200, 0]);
      expect(hoy).toEqual([0, 0, 0]);
      expect(avisos.join(' ')).toContain(`Este documento ya se declaró en el período ${M.slice(0, 7)}`);
    },
  );

  it('el mes ya no se puede regenerar: la partida tiene su reversa en otro', async () => {
    const respuesta = await regenerarM();

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('reversa_en_otro_periodo');
  });

  it('lo registrado después de declarar no iba en la declaración: se anula', async () => {
    await declararM();
    const documentoId = await comprar();

    const { avisos } = await anular(documentoId);

    expect(await estados(documentoId)).toEqual(['anulada']);
    expect(avisos.join(' ')).not.toContain('ya se declaró');
  });

  it('y si el mes se rectificó antes de anular, se reversa', async () => {
    const documentoId = await comprar();
    await declararM();

    await anular(documentoId);

    expect(await netoDelDocumento(documentoId)).toEqual(QUEDA_POR_RECTIFICAR);
  });

  it('una nota de crédito declarada se reversa y avisa que la SAT puede no aceptarlo', async () => {
    const facturaId = await comprar();
    const notaId = await documentos.registrarNota('NCRE', facturaId, {
      total: '1120.00',
      fechaRecepcion: diaDe(M),
    });
    await declararM();

    const { avisos } = await anular(notaId);

    expect(await reversaDe(notaId)).toEqual(
      expect.arrayContaining([
        ['Gasto de medicinas', 1000, 0],
        ['IVA por rectificar', 120, 0],
        ['Proveedores', 0, 1120],
      ]),
    );
    expect(avisos.join(' ')).toContain('la SAT puede no aceptarlo');
  });

  it('con ISR retenido, la reversa devuelve también la retención', async () => {
    await configurarEmpresa(escenario.cuenta, { esAgenteDeRetencionIsr: true });
    const { proveedorId } = await registrarProveedor(escenario.cuenta, 'Simplificado', {
      secciones: { 'libro-de-compras': { regimenIsr: 'opcional_simplificado' } },
    });
    const documentoId = await comprar({ proveedorId, nitEmisor: nitValido('2000001') });
    await declararM();

    await anular(documentoId);

    expect((await reversaDe(documentoId)).sort()).toEqual(
      [
        ['Gasto de medicinas', 0, 10000],
        ['IVA por rectificar', 0, 1200],
        ['Proveedores', 10700, 0],
        ['Retenciones por pagar', 500, 0],
      ].sort(),
    );
  });
});

describe('eliminar lo que ya iba en una declaración', () => {
  const eliminar = (documentoId: string) => propietario().delete(`${RUTA_DOCUMENTOS}/${documentoId}`);

  it('con crédito fiscal se rechaza; lo de fuera del libro se elimina', async () => {
    const enElLibro = await comprar();
    const recibo = await comprar({
      tipo: 'recibo',
      autorizacionFel: null,
      motivoFueraDelLibro: 'sin_fel',
    });
    await declararM();

    const rechazada = await eliminar(enElLibro);

    expect(rechazada.estado, JSON.stringify(rechazada.cuerpo)).toBe(409);
    expect(rechazada.cuerpo.error.codigo).toBe('documento_ya_declarado');
    exigir(await eliminar(recibo));
  });
});

describe('mes contable cerrado sin declarar', () => {
  it('la anulación reversa en el primer mes abierto y devuelve el IVA crédito', async () => {
    const documentoId = await documentos.registrar({ fechaEmision: '2026-01-15', fechaRecepcion: '2026-01-15' });
    exigir(await cerrarMes(propietario(), 1, { motivo: 'Prueba' }));

    await anular(documentoId);

    expect(await reversaDe(documentoId)).toContainEqual(['IVA crédito fiscal', 0, 120]);
    await proveedores('2026-01-31');
  });
});

describe('sin crédito fiscal', () => {
  beforeAll(async () => {
    escenario = await prepararEscenarioDeHechos(entorno, 'declaradasincredito');
    documentos = new DocumentosPorPagarDePrueba(escenario, diaDe(M));
    const pequeno = { regimenIva: 'pequeno_contribuyente', agenteDeRetencionIva: 'ninguno' };
    await configurarEmpresa(escenario.cuenta, { ...pequeno, esAgenteDeRetencionIsr: false });
  });

  it('un error de captura de un mes declarado se anula, sin avisos de rectificar, y se puede eliminar', async () => {
    const anulada = await comprar();
    const borrada = await comprar();
    await declararM();

    const { avisos } = await anular(anulada);

    expect(await estados(anulada)).toEqual(['anulada']);
    expect(avisos.join(' ')).not.toMatch(/declar|rectific/);
    exigir(await propietario().delete(`${RUTA_DOCUMENTOS}/${borrada}`));
  });
});
