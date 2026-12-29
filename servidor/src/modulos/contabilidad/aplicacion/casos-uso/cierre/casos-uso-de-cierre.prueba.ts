import { beforeEach, describe, expect, it } from 'vitest';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import {
  armarEscenarioDeCierre,
  cerrarConSuHuella,
  operador,
  type EscenarioDeCierre,
} from '../../../pruebas/escenario-de-cierre.soporte.js';

let escenario: EscenarioDeCierre;

beforeEach(async () => {
  escenario = await armarEscenarioDeCierre();
});

const enero = { ejercicio: 2026, mes: 1 };
const codigos = (revision: { hallazgos: Array<{ codigo: string }> }) => revision.hallazgos.map((h) => h.codigo);

describe('revisar el cierre', () => {
  it('reprocesa antes de armar la lista, y la misma revisión da la misma huella', async () => {
    const primera = await escenario.revisar.ejecutar(operador, enero);
    const segunda = await escenario.revisar.ejecutar(operador, enero);

    expect(escenario.reprocesador.llamadas).toBe(2);
    expect(primera.huella).toBe(segunda.huella);
    expect(primera.huella).toHaveLength(64);
    expect(primera.cifras.map((c) => c.valor)).toEqual(['3', '300.00', '300.00']);
  });

  it('toma el candado de contabilizar antes de leer el inicio', async () => {
    escenario.inicios.bitacora.length = 0;
    await escenario.revisar.ejecutar(operador, enero);
    expect(escenario.inicios.bitacora.slice(0, 2)).toEqual(['candado', 'inicio']);
  });

  it('sin el inicio de la contabilidad no hay nada que revisar', async () => {
    escenario.inicios.vaciar();
    await expect(escenario.revisar.ejecutar(operador, enero)).rejects.toThrow(ContabilidadSinIniciar);
  });

  it('un mes anterior al inicio no se revisa', async () => {
    await expect(escenario.revisar.ejecutar(operador, { ejercicio: 2025, mes: 12 })).rejects.toMatchObject({
      codigo: 'periodo_anterior_al_inicio',
    });
  });

  it('avisa de los meses sin cerrar con más de dos meses de atraso, sin contar el que se revisa', async () => {
    const revision = await escenario.revisar.ejecutar(operador, { ejercicio: 2026, mes: 3 });
    const atraso = revision.hallazgos.find((h) => h.codigo === 'meses_abiertos_atrasados')!;

    expect(atraso.nivel).toBe('aviso');
    expect(atraso.mensaje).toContain('enero, febrero, abril, mayo y junio de 2026');
    expect(atraso.mensaje).not.toContain('marzo');
    expect(atraso.mensaje).not.toContain('agosto');
    expect(atraso.mensaje).not.toMatch(/art\.|Trib|5,000/);
    expect(revision.exigeMotivo).toBe(false);
  });

  it('lo que sigue con error, sin hecho o en el mayor distinto de lo que dicen los módulos pide motivo', async () => {
    escenario.consultas.hechosSinResolverEnElMes = 2;
    escenario.consultas.sinHecho = 1;
    escenario.modulos.respuestas = [
      {
        modulo: 'cuentas-por-pagar',
        saldos: {
          nombreDelModulo: 'Cuentas por pagar',
          lineas: [{ rol: 'proveedores', llave: null, terceroId: null, montoCentavos: -50000, etiqueta: 'Proveedor' }],
          pendientes: ['Falta cerrar la depreciación'],
        },
      },
    ];
    escenario.enlaces.cuentas = { proveedores: escenario.banco.id };
    escenario.consultas.mayor.set(escenario.banco.id, -40000);
    escenario.consultas.manuales = 1;

    const revision = await escenario.revisar.ejecutar(operador, enero);

    expect(codigos(revision)).toEqual(
      expect.arrayContaining(['hechos_sin_partida', 'cuadratura_con_diferencia', 'pendiente_de_un_modulo']),
    );
    const cuadratura = revision.hallazgos.find((h) => h.codigo === 'cuadratura_con_diferencia')!;
    expect(cuadratura.mensaje).toContain('acreedor Q 400.00');
    expect(cuadratura.mensaje).toContain('acreedor Q 500.00');
    expect(cuadratura.mensaje).toContain('1 partida(s) manual(es)');
    expect(revision.exigeMotivo).toBe(true);
  });

  it('la puente de apertura y la transitoria con saldo, y las reversas de ejercicios cerrados, piden motivo', async () => {
    escenario.enlaces.cuentas = {
      puente_de_apertura: escenario.banco.id,
      apertura_por_regularizar: escenario.caja.id,
      ajustes_de_ejercicios_anteriores: escenario.caja.id,
    };
    escenario.consultas.mayor.set(escenario.banco.id, 2500);
    escenario.consultas.mayor.set(escenario.caja.id, -1000);
    escenario.consultas.reversas = 2;

    const revision = await escenario.revisar.ejecutar(operador, enero);

    expect(codigos(revision)).toEqual(
      expect.arrayContaining([
        'puente_de_apertura_con_saldo',
        'apertura_por_regularizar_con_saldo',
        'reversas_en_un_ejercicio_cerrado',
      ]),
    );
    expect(revision.hallazgos.filter((h) => h.nivel === 'pide_motivo')).toHaveLength(3);
  });

  it('las retenciones de apertura con saldo piden motivo; sin saldo, no', async () => {
    escenario.enlaces.cuentas = { retenciones_de_apertura: escenario.banco.id };
    escenario.consultas.mayor.set(escenario.banco.id, -50_000);

    const conSaldo = await escenario.revisar.ejecutar(operador, enero);

    const hallazgo = conSaldo.hallazgos.find((h) => h.codigo === 'retenciones_de_apertura_con_saldo');
    expect(hallazgo).toMatchObject({ nivel: 'pide_motivo' });
    expect(hallazgo?.mensaje).toContain('acreedor Q 500.00');
    expect(conSaldo.exigeMotivo).toBe(true);
    escenario.consultas.mayor.set(escenario.banco.id, 0);
    expect(codigos(await escenario.revisar.ejecutar(operador, enero))).not.toContain(
      'retenciones_de_apertura_con_saldo',
    );
  });

  it('solo al cerrar diciembre recuerda el corte de proveedores, no al cerrar el año', async () => {
    escenario.reloj.fecha = '2027-01-10';
    const diciembre = await escenario.revisar.ejecutar(operador, { ejercicio: 2026, mes: 12 });
    expect(codigos(diciembre)).toContain('corte_de_proveedores');
    const delAnio = await escenario.revisar.ejecutar(operador, { ejercicio: 2026, mes: 13 });
    expect(codigos(delAnio)).not.toContain('corte_de_proveedores');
    expect(codigos(await escenario.revisar.ejecutar(operador, enero))).not.toContain('corte_de_proveedores');
  });
});

describe('cerrar un mes', () => {
  it('no cierra el período 13: eso es el cierre del ejercicio', async () => {
    const trece = { ejercicio: 2026, mes: 13 };

    await expect(escenario.cerrar.ejecutar(operador, trece, { huella: 'x' })).rejects.toMatchObject({
      codigo: 'use_cerrar_ejercicio',
    });
    expect(escenario.auditoria.entradas).toEqual([]);
  });

  it('guarda los saldos, numera el Diario, cierra el mes y lo audita con su revisión', async () => {
    const cierre = await cerrarConSuHuella(escenario, 1);

    expect(cierre).toMatchObject({ partidasNumeradas: 3, cuentasConSaldos: 1 });
    expect(cierre.periodo).toMatchObject({
      ejercicio: 2026,
      mes: 1,
      estado: 'cerrado',
      cerradoPor: operador.usuarioId,
    });
    expect(escenario.saldos.guardados.get('2026-1')).toHaveLength(1);
    expect(escenario.diario.numerados).toEqual(['2026-1']);
    expect(escenario.auditoria.acciones()).toEqual(['contabilidad.periodos:cerrar']);
    expect(escenario.auditoria.entradas[0]!.anterior).toMatchObject({
      periodo: '2026-01',
      saldos: [{ cuentaId: 'cuenta-1', debe: '100.00', haber: '100.00' }],
    });
  });

  it('el monto que otro módulo estima se ve al revisar y no queda en el cierre ni en la auditoría', async () => {
    const aviso = { codigo: 'labores_sin_planilla', etiqueta: 'Labores sin planilla', cantidad: 2 };
    escenario.avisosDeModulos.delMes = async () => [{ ...aviso, montoCentavos: 123456 }];
    const revision = await escenario.revisar.ejecutar(operador, enero);
    expect(revision.hallazgos).toContainEqual({
      ...{ codigo: 'labores_sin_planilla', nivel: 'aviso' },
      mensaje: 'Labores sin planilla: 2 (estimado Q 1,234.56)',
    });
    // Sin el monto, al cerrar: la huella que se vio al revisar sigue valiendo.
    escenario.avisosDeModulos.delMes = async () => [{ ...aviso, montoCentavos: null }];

    await escenario.cerrar.ejecutar(operador, enero, { huella: revision.huella, motivo: 'Cierre del mes' });

    const guardado = JSON.stringify(escenario.auditoria.entradas[0]!.anterior);
    expect(guardado).toContain('Labores sin planilla: 2');
    expect(guardado).not.toContain('1,234.56');
    expect(guardado).not.toContain('soloAlRevisar');
  });

  it('crea los meses del ejercicio desde el inicio y no deja saltarse ninguno', async () => {
    const intento = cerrarConSuHuella(escenario, 3);

    await expect(intento).rejects.toMatchObject({ codigo: 'mes_anterior_abierto', detalles: { periodo: '2026-01' } });
    expect((await escenario.periodos.listar()).map((p) => p.mes)).toEqual([1, 2, 3]);
    expect(escenario.diario.numerados).toEqual([]);
  });

  it('cierra en orden y el siguiente mes por cerrar avanza', async () => {
    await cerrarConSuHuella(escenario, 1);
    await cerrarConSuHuella(escenario, 2);

    const lista = await escenario.listarPeriodos.ejecutar(operador);

    expect(lista.siguienteMes).toEqual({ ejercicio: 2026, mes: 3 });
    expect(lista.ultimoCerrado).toEqual({ ejercicio: 2026, mes: 2 });
    expect(lista.periodos.map((p) => p.estado)).toEqual(['cerrado', 'cerrado']);
  });

  it('una huella distinta a la de la revisión se rechaza sin tocar nada', async () => {
    const intento = escenario.cerrar.ejecutar(operador, enero, { huella: 'a'.repeat(64) });

    await expect(intento).rejects.toMatchObject({ codigo: 'revision_cambio' });
    expect(escenario.diario.numerados).toEqual([]);
    expect(escenario.saldos.guardados.size).toBe(0);
  });

  it('un mes cerrado no se cierra otra vez, y uno definitivo tampoco', async () => {
    await cerrarConSuHuella(escenario, 1);
    await expect(cerrarConSuHuella(escenario, 1)).rejects.toMatchObject({ codigo: 'periodo_ya_cerrado' });

    escenario.periodos.poner(enero, 'definitivo');
    await expect(cerrarConSuHuella(escenario, 1)).rejects.toMatchObject({ codigo: 'periodo_definitivo' });
  });

  it('cuenta con error solo lo que afecta al mes y dice aparte lo de meses posteriores', async () => {
    escenario.consultas.conError = { hastaElMes: 1, posteriores: 3 };

    const revision = await escenario.revisar.ejecutar(operador, enero);

    expect(revision.reproceso).toMatchObject({ conError: 1, conErrorPosteriores: 3 });
  });

  it('con hallazgos que piden motivo exige el motivo y lo guarda en el período', async () => {
    escenario.consultas.hechosSinResolverEnElMes = 1;

    await expect(cerrarConSuHuella(escenario, 1)).rejects.toMatchObject({ codigo: 'motivo_de_cierre_requerido' });
    await expect(cerrarConSuHuella(escenario, 1, '   ')).rejects.toMatchObject({
      codigo: 'motivo_de_cierre_requerido',
    });
    const cierre = await cerrarConSuHuella(escenario, 1, ' Lo resuelve el contador ');

    expect(cierre.periodo.motivoDeCierre).toBe('Lo resuelve el contador');
    expect(escenario.auditoria.entradas[0]).toMatchObject({ motivo: 'Lo resuelve el contador' });
  });
});

describe('reabrir un mes', () => {
  it('borra los saldos y los números de Diario, audita lo que había y suma la reapertura', async () => {
    await cerrarConSuHuella(escenario, 1);

    const reabierto = await escenario.reabrir.ejecutar(operador, enero, { motivo: ' Falta una factura ' });

    expect(reabierto).toMatchObject({ estado: 'abierto', vecesReabierto: 1, cerradoEn: null });
    expect(escenario.saldos.guardados.has('2026-1')).toBe(false);
    expect(escenario.diario.quitados).toEqual(['2026-1']);
    expect(escenario.auditoria.acciones()).toEqual(['contabilidad.periodos:cerrar', 'contabilidad.periodos:reabrir']);
    expect(escenario.auditoria.entradas[1]).toMatchObject({
      motivo: 'Falta una factura',
      anterior: { periodo: '2026-01', numerosDeDiarioQuitados: 3, saldos: [{ cuentaId: 'cuenta-1' }] },
    });
  });

  it('pide el motivo', async () => {
    await cerrarConSuHuella(escenario, 1);
    await expect(escenario.reabrir.ejecutar(operador, enero, { motivo: '  ' })).rejects.toMatchObject({
      codigo: 'motivo_de_reapertura_requerido',
    });
  });

  it('solo reabre el último cerrado', async () => {
    await cerrarConSuHuella(escenario, 1);
    await cerrarConSuHuella(escenario, 2);

    await expect(escenario.reabrir.ejecutar(operador, enero, { motivo: 'x' })).rejects.toMatchObject({
      codigo: 'solo_se_reabre_el_ultimo',
      detalles: { periodo: '2026-02' },
    });
    await escenario.reabrir.ejecutar(operador, { ejercicio: 2026, mes: 2 }, { motivo: 'x' });
    await escenario.reabrir.ejecutar(operador, enero, { motivo: 'x' });
  });

  it('no reabre un mes abierto, uno que no existe ni uno definitivo', async () => {
    await cerrarConSuHuella(escenario, 1);
    await expect(
      escenario.reabrir.ejecutar(operador, { ejercicio: 2026, mes: 8 }, { motivo: 'x' }),
    ).rejects.toMatchObject({ codigo: 'no_encontrado' });

    escenario.periodos.poner(enero, 'definitivo');
    await expect(escenario.reabrir.ejecutar(operador, enero, { motivo: 'x' })).rejects.toMatchObject({
      codigo: 'periodo_definitivo',
    });
  });
});

describe('cerrar un mes que no ha terminado', () => {
  it('rechaza el mes en curso y deja cerrar el que ya pasó', async () => {
    escenario.reloj.fecha = '2026-03-31';
    await cerrarConSuHuella(escenario, 1);
    await cerrarConSuHuella(escenario, 2);
    await expect(cerrarConSuHuella(escenario, 3)).rejects.toMatchObject({
      codigo: 'mes_sin_terminar',
      detalles: { periodo: '2026-03', hasta: '2026-03-31' },
    });
    escenario.reloj.fecha = '2026-04-01';
    await expect(cerrarConSuHuella(escenario, 3)).resolves.toBeDefined();
  });
});
