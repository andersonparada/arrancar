/**
 * CT-ORI-d: la apertura trae las compras de activos que al inicio seguían sin capitalizar y la puente se salda con lo
 * que se capitaliza después. Las pruebas van en orden y comparten la empresa: cada caso mide lo que mueve la vista
 * previa antes de armar la apertura y, después, lo que mueve el mayor.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/contabilidad.contratos.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  anularCosto,
  armar,
  cambioDeLaPuente,
  capitalizarLinea,
  carga,
  comprar,
  CORTE,
  descartar,
  devolver,
  DICIEMBRE,
  exigir,
  notaDeCredito,
  prepararPuente,
  puente,
  puenteEnLaPrevia,
  vistaPrevia,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
type Caso = 'entera' | 'parcial' | 'conNota' | 'nota' | 'devuelta' | 'despues' | 'control' | 'anulada';
const lineas = {} as Record<Caso, string>;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puenteactivos');
});

/** Lo que el caso mueve en la línea de la puente de la vista previa. */
async function enLaPrevia(hacer: () => Promise<unknown>): Promise<number> {
  const antes = await puenteEnLaPrevia(p);
  await hacer();
  return (await puenteEnLaPrevia(p)) - antes;
}

describe('antes de armar: qué entra en la línea de la puente', () => {
  it('entra la compra sin capitalizar y, de la capitalizada en parte, lo que falta', async () => {
    lineas.entera = p.lineaPrevia;
    expect(await puenteEnLaPrevia(p)).toBe(1_000_000);
    expect(
      await enLaPrevia(async () => {
        lineas.parcial = (await comprar(p)).lineaId;
        await capitalizarLinea(p, { lineaId: lineas.parcial, monto: '4000.00', instante: DICIEMBRE });
      }),
    ).toBe(600_000);
  });

  it('la nota de crédito pendiente resta; una nota sin marca no entra', async () => {
    expect(
      await enLaPrevia(async () => {
        const factura = await comprar(p);
        lineas.conNota = factura.lineaId;
        lineas.nota = await notaDeCredito(p, factura.documentoId);
      }),
    ).toBe(800_000);
    expect(
      await enLaPrevia(async () => {
        const factura = await comprar(p);
        await capitalizarLinea(p, { lineaId: factura.lineaId, monto: '10000.00', instante: DICIEMBRE });
        await notaDeCredito(p, factura.documentoId, { marcada: false });
      }),
    ).toBe(0);
  });

  it('lo descartado al armar no entra, sin importar cuándo se descartó; lo devuelto a la bandeja, sí', async () => {
    expect(await enLaPrevia(async () => descartar(p, (await comprar(p)).lineaId, DICIEMBRE))).toBe(0);
    expect(await enLaPrevia(async () => descartar(p, (await comprar(p)).lineaId))).toBe(0);
    expect(
      await enLaPrevia(async () => {
        lineas.devuelta = (await comprar(p)).lineaId;
        await descartar(p, lineas.devuelta, DICIEMBRE);
        exigir(await devolver(p, lineas.devuelta));
      }),
    ).toBe(1_000_000);
    lineas.despues = (await comprar(p)).lineaId;
  });

  it('el bien de control no entra, sea de diciembre o de enero; el de diciembre deshecho en enero, sí', async () => {
    const control = async (instante?: string) => {
      const { lineaId } = await comprar(p);
      const datos = { lineaId, monto: '10000.00', tipoDeRegistro: 'bien_de_control' as const, instante };
      return { lineaId, ...(await capitalizarLinea(p, datos)) };
    };

    expect(await enLaPrevia(() => control(DICIEMBRE))).toBe(0);
    expect(await enLaPrevia(() => control())).toBe(0);
    expect(
      await enLaPrevia(async () => {
        const { lineaId, costoId } = await control(DICIEMBRE);
        lineas.control = lineaId;
        await anularCosto(p, costoId);
      }),
    ).toBe(1_000_000);
  });

  it('el costo de diciembre anulado en enero deja la apertura igual y la puente con su saldo', async () => {
    const antes = await puente(p);

    const cambio = await enLaPrevia(async () => {
      lineas.anulada = (await comprar(p)).lineaId;
      const { costoId } = await capitalizarLinea(p, {
        lineaId: lineas.anulada,
        monto: '10000.00',
        instante: DICIEMBRE,
      });
      await anularCosto(p, costoId);
    });

    expect(cambio).toBe(0);
    expect((await puente(p)) - antes).toBe(1_000_000);
  });

  it('capitalizada en diciembre, con el costo anulado y la línea descartada, la línea es acreedora', async () => {
    const antes = await puente(p);

    const cambio = await enLaPrevia(async () => {
      const { lineaId } = await comprar(p);
      const { costoId } = await capitalizarLinea(p, { lineaId, monto: '10000.00', instante: DICIEMBRE });
      await anularCosto(p, costoId);
      await descartar(p, lineaId);
    });

    expect(cambio).toBe(-1_000_000);
    expect((await puente(p)) - antes).toBe(1_000_000);
  });

  it('la compra anulada después del corte sigue en la apertura aunque todavía no se haya armado', async () => {
    const cambio = await enLaPrevia(async () => {
      const factura = await comprar(p);
      const { costoId } = await capitalizarLinea(p, {
        lineaId: factura.lineaId,
        monto: '10000.00',
        instante: DICIEMBRE,
      });
      await anularCosto(p, costoId);
      const ruta = `/api/libro-de-compras/documentos/${factura.documentoId}/anular`;
      exigir(
        await p.e.cuenta.propietario.post(ruta, {
          causa: 'fel_anulada_por_el_emisor',
          motivo: 'Anulada por el emisor',
        }),
      );
    });

    // Suma la compra, anulada en enero, y resta su costo de diciembre: la anulación la quita después de armar (CT-ORI-h).
    expect(cambio).toBe(0);
  });

  it('la factura de enero llevada a una mejora de diciembre es acreedora y la salda su partida', async () => {
    const { lineaId: base } = await comprar(p);
    const { activoId } = await capitalizarLinea(p, { lineaId: base, monto: '10000.00', instante: DICIEMBRE });
    const uso = { fechaDeInicioDeUso: '2025-12-15', porcentajeFiscal: '20.00', vidaUtilContableMeses: 60 };
    exigir(await p.e.cuenta.propietario.post(`/api/activos-fijos/activos/${activoId}/poner-en-uso`, uso));
    const antes = await puente(p);

    const cambio = await enLaPrevia(async () => {
      const { lineaId } = await comprar(p, { fecha: '2026-01-04' });
      const mejora = {
        ...{ activoId, clase: 'mejora', fecha: '2025-12-28', descripcion: 'Carrocería' },
        lineas: [{ lineaId, monto: '10000.00' }],
      };
      exigir(await p.e.cuenta.propietario.post('/api/activos-fijos/mejoras', mejora), 201);
    });

    expect(cambio).toBe(-1_000_000);
    expect((await puente(p)) - antes).toBe(1_000_000);
  });

  it('el costo capitalizado el 31 de diciembre a las 21:00 de Guatemala cuenta en diciembre', async () => {
    const instante = '2026-01-01T03:00:00.000Z';

    const cambio = await enLaPrevia(async () => {
      const { lineaId } = await comprar(p);
      await capitalizarLinea(p, { lineaId, monto: '10000.00', instante });
    });

    expect(cambio).toBe(0);
  });

  it('avisa las compras y las notas por separado, y la parte que no explican', async () => {
    const modulo = await vistaPrevia(p);

    expect(modulo?.pendientes).toContain(
      'Hay 6 compras de activos sin capitalizar antes del inicio, por Q 56,000.00. Si alguna ya está en los saldos ' +
        'iniciales o es un gasto, descártela antes de armar la apertura. También hay 1 nota de crédito sin aplicar, ' +
        'por Q 2,000.00.',
    );
    expect(modulo?.pendientes).toContain(
      'La línea incluye Q 20,000.00 de costos capitalizados antes del inicio cuya compra ya no suma en la puente ' +
        '(factura posterior o anulada, o línea descartada o llevada a bien de control). Se cancela con la partida de ' +
        'la factura o de la anulación del costo; no la corrija a mano.',
    );
  });
});

describe('la apertura armada y lo que se capitaliza después', () => {
  let alArmar: number;

  beforeAll(async () => {
    const previa = await puenteEnLaPrevia(p);
    const antes = await puente(p);
    exigir(await armar(p));
    alArmar = (await puente(p)) - antes;
    // La compra anulada antes de armar entra en la apertura y su contraria la quita enseguida (CT-ORI-h).
    expect(alArmar).toBe(previa - 1_000_000);
  });

  const capitalizado = (lineaId: string, monto: string) =>
    cambioDeLaPuente(p, () => capitalizarLinea(p, { lineaId, monto }));

  it('cada compra pendiente se salda al capitalizarla', async () => {
    expect(await capitalizado(lineas.entera, '10000.00')).toBe(-1_000_000);
    expect(await capitalizado(lineas.parcial, '6000.00')).toBe(-600_000);
    expect(await capitalizado(lineas.devuelta, '10000.00')).toBe(-1_000_000);
    expect(await capitalizado(lineas.control, '10000.00')).toBe(-1_000_000);
    expect(await capitalizado(lineas.anulada, '10000.00')).toBe(-1_000_000);
    const conNota = await cambioDeLaPuente(p, async () => {
      const { activoId } = await capitalizarLinea(p, { lineaId: lineas.conNota, monto: '10000.00' });
      await capitalizarLinea(p, { lineaId: lineas.nota, monto: '-2000.00', activoId });
    });
    expect(conNota).toBe(-800_000);
  });

  it('lo descartado después de armar sale de la puente y el rearme no lo cuenta dos veces', async () => {
    await descartar(p, lineas.despues);
    expect(await puente(p)).toBe(0);

    exigir(await carga(p, 'reabrir'));
    exigir(await carga(p, 'cerrar'));

    expect(await puente(p)).toBe(0);
    // Lo único en la transitoria: la deuda de la compra anulada, que Cuentas por pagar (apagado) no informó.
    expect(await saldoDeLaCuenta(p.cuentas.transitoria)).toBe(1_120_000);
  });

  it('la cuadratura informa la puente, aun en cero', async () => {
    const operador = await operadorDeLaCuenta(p.e.cuenta);
    const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', {
        fecha: CORTE,
        proposito: 'cuadratura',
      }),
    );
    const deActivos = respuestas.find(({ modulo }) => modulo === 'activos-fijos')!.respuesta;

    expect(deActivos.lineas.map(({ rol }) => rol)).toContain('puente_compras_de_activos');
  });
});
