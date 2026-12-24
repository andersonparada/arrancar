import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CostoManualRequerido, ExistenciaNegativa } from '../../../dominio/costeo/errores.js';
import {
  AjusteNoAprobado,
  AjusteNoPorAprobar,
  AjusteInvalido,
  AprobarLoPropio,
} from '../../../dominio/errores-de-ajuste.js';
import { MesCerrado } from '../../../dominio/errores-de-kardex.js';
import {
  AVISO_APROBADO_CON_IVA_POR_SU_CAUSA,
  AVISO_APROBADO_SIN_SOPORTE,
  AVISO_DE_SOPORTE_ANTES_DE_APROBAR,
  AVISO_SIN_DATOS_FISCALES,
} from '../../../dominio/regla-de-iva.js';
import { EscenarioDeAjustes } from '../../../pruebas/escenario-de-ajustes.js';
import { ARTICULO, BODEGA } from '../../../pruebas/escenario-del-kardex.js';

let e: EscenarioDeAjustes;

beforeEach(async () => {
  e = new EscenarioDeAjustes();
  await e.registrarEntrada();
  e.publicador.publicados.length = 0;
});

describe('RegistrarAjuste', () => {
  it('nace por aprobar y no mueve el inventario', async () => {
    const ajuste = await e.registrarAjuste([e.linea('-10')]);

    expect(ajuste).toMatchObject({ numero: 1, estado: 'por_aprobar', documentoId: null });
    expect(ajuste.lineas[0]).toMatchObject({ cantidad: '-10.0000', causa: 'sin_causa_exceptuada' });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(1_000_000n);
    expect(e.publicador.publicados).toEqual([]);
  });

  it('avisa qué soporte necesita un faltante exceptuado antes de aprobarlo', async () => {
    const ajuste = await e.registrarAjuste([e.linea('-10', { causa: 'caso_fortuito' })]);

    expect(ajuste.avisos).toEqual([AVISO_DE_SOPORTE_ANTES_DE_APROBAR]);
  });

  it('rechaza una causa que no corresponde al signo y el ajuste vacío', async () => {
    await expect(e.registrarAjuste([e.linea('-10', { causa: 'sobrante' })])).rejects.toThrow(AjusteInvalido);
    await expect(e.registrarAjuste([])).rejects.toThrow(AjusteInvalido);
  });

  it('pasa la cantidad escrita en quintales a libras y conserva el signo', async () => {
    const ajuste = await e.registrarAjuste([e.linea('-0.5', { unidadId: 'qq' })]);

    expect(ajuste.lineas[0]!.cantidad).toBe('-50.0000');
  });

  it('con la aprobación apagada aprueba en el mismo paso, y pide también el permiso de aprobar', async () => {
    e.politica.politica.requiereAprobacion = false;

    const ajuste = await e.registrarAjuste([e.linea('-10')]);

    expect(ajuste.estado).toBe('aprobado');
    expect(e.publicador.nombres()).toEqual(['inventarios.ajuste_aprobado']);
    const sinPermiso = { ...e.vistaDelAjuste, puedeAprobar: false };
    const caso = await import('./registrar-ajuste.js');
    await expect(
      new caso.RegistrarAjuste(e.dependenciasDeAjustes).ejecutar(e.operador, e.ajuste([e.linea('-1')]), sinPermiso),
    ).rejects.toThrow(AccesoDenegado);
  });
});

describe('AprobarAjuste: faltantes', () => {
  it('crea el documento del kardex con el faltante al costo del método y publica el evento', async () => {
    const registrado = await e.registrarAjuste([e.linea('-10')]);

    const aprobado = await e.aprobarAjuste(registrado.id);

    expect(aprobado).toMatchObject({ estado: 'aprobado', requiereFactura: true });
    expect(aprobado.lineas[0]).toMatchObject({ costoTotal: '20.00', requiereFactura: true });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(900_000n);
    const documento = [...e.kardex.documentosGuardados.values()].find((d) => d.clase === 'ajuste')!;
    expect(documento).toMatchObject({ numero: 1, ajusteId: registrado.id, requiereFactura: true });
    expect(e.auditoria.acciones()).toContain('inventarios.ajustes:autorizar');
    const [evento] = e.publicador.publicados;
    expect(evento!.nombre).toBe('inventarios.ajuste_aprobado');
    expect(evento!.datos).toMatchObject({
      ajusteId: registrado.id,
      renglones: [
        { causa: 'sin_causa_exceptuada', requiereFactura: true, costoCentavos: 2000, destinoDelSobrante: null },
      ],
    });
  });

  it('un faltante con el acta completa (número y archivo) no exige factura', async () => {
    const registrado = await e.registrarAjuste([
      e.linea('-10', { causa: 'robo_o_hurto', soporteNumero: 'Denuncia 123' }),
    ]);
    await e.subirSoporte(registrado.id, registrado.lineas[0]!.id);

    const aprobado = await e.aprobarAjuste(registrado.id);

    expect(aprobado.requiereFactura).toBe(false);
    expect(aprobado.lineas[0]).toMatchObject({ requiereFactura: false, tieneArchivo: true });
  });

  it('un faltante con el número pero sin el archivo sigue exigiendo factura', async () => {
    const registrado = await e.registrarAjuste([e.linea('-10', { causa: 'caso_fortuito', soporteNumero: 'Acta 9' })]);

    expect((await e.aprobarAjuste(registrado.id)).requiereFactura).toBe(true);
  });

  it('no exige factura si la empresa está en un régimen sin débito (V-3)', async () => {
    e.fiscal.regimen = 'pequeno_contribuyente';
    const registrado = await e.registrarAjuste([e.linea('-10')]);

    expect((await e.aprobarAjuste(registrado.id)).requiereFactura).toBe(false);
  });

  it('no deja la existencia negativa ni aprueba en un mes cerrado, y el ajuste sigue por aprobar', async () => {
    const mucho = await e.registrarAjuste([e.linea('-500')]);
    await expect(e.aprobarAjuste(mucho.id)).rejects.toThrow(ExistenciaNegativa);
    const cerrado = await e.registrarAjuste([e.linea('-1')]);
    e.cierres.cerrados = ['2026-09-01'];

    await expect(e.aprobarAjuste(cerrado.id)).rejects.toThrow(MesCerrado);
    expect((await e.ajustes.obtener(cerrado.id)).estado).toBe('por_aprobar');
  });
});

describe('AprobarAjuste: reglas de la aprobación', () => {
  it('quien registró no aprueba, salvo que la empresa lo permita', async () => {
    const registrado = await e.registrarAjuste([e.linea('-10')]);

    await expect(e.aprobarAjuste(registrado.id, e.operador)).rejects.toThrow(AprobarLoPropio);
    e.politica.politica.aprobarLoPropio = true;
    expect((await e.aprobarAjuste(registrado.id, e.operador)).estado).toBe('aprobado');
  });

  it('con la aprobación apagada, quien registró sí aprueba lo suyo', async () => {
    const registrado = await e.registrarAjuste([e.linea('-10')]);
    e.politica.politica.requiereAprobacion = false;

    expect((await e.aprobarAjuste(registrado.id, e.operador)).estado).toBe('aprobado');
  });

  it('no aprueba dos veces ni uno que no existe, y toma la fila del ajuste', async () => {
    const registrado = await e.registrarAjuste([e.linea('-10')]);
    await e.aprobarAjuste(registrado.id);

    await expect(e.aprobarAjuste(registrado.id)).rejects.toThrow(AjusteNoPorAprobar);
    await expect(e.aprobarAjuste(crypto.randomUUID())).rejects.toThrow(RecursoNoEncontrado);
    expect(e.ajustes.bloqueados).toContain(registrado.id);
  });
});

describe('avisos del IVA al aprobar', () => {
  const avisosAlAprobarLineas = async (...lineas: ReturnType<EscenarioDeAjustes['linea']>[]) =>
    (await e.aprobarAjuste((await e.registrarAjuste(lineas)).id)).avisos;

  it.each(['perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto'] as const)(
    '%s sin soporte: manda a facturar',
    async (causa) => {
      expect(await avisosAlAprobarLineas(e.linea('-1', { causa }))).toEqual([AVISO_APROBADO_SIN_SOPORTE]);
    },
  );

  it('con número y sin archivo también manda a facturar', async () => {
    const linea = e.linea('-1', { causa: 'robo_o_hurto', soporteNumero: 'Denuncia 1' });

    expect(await avisosAlAprobarLineas(linea)).toEqual([AVISO_APROBADO_SIN_SOPORTE]);
  });

  it('sin causa que lo exceptúe lo dice, y una sola vez con varias líneas', async () => {
    const avisos = await avisosAlAprobarLineas(e.linea('-1'), e.linea('-2'));

    expect(avisos).toEqual([AVISO_APROBADO_CON_IVA_POR_SU_CAUSA]);
  });

  it('sin datos fiscales lo dice una vez, junto a cada aviso', async () => {
    e.fiscal.regimen = null;
    const lineas = [e.linea('-1', { causa: 'caso_fortuito' }), e.linea('-1', { causa: 'robo_o_hurto' })];

    expect(await avisosAlAprobarLineas(...lineas)).toEqual([AVISO_SIN_DATOS_FISCALES, AVISO_APROBADO_SIN_SOPORTE]);
  });

  it('no avisa de IVA con el soporte completo ni en un régimen sin débito', async () => {
    const linea = e.linea('-1', { causa: 'robo_o_hurto', soporteNumero: 'Denuncia 2' });
    const registrado = await e.registrarAjuste([linea]);
    await e.subirSoporte(registrado.id, registrado.lineas[0]!.id);

    expect((await e.aprobarAjuste(registrado.id)).avisos).toEqual([]);
    e.fiscal.regimen = 'pequeno_contribuyente';
    expect(await avisosAlAprobarLineas(e.linea('-1'))).toEqual([]);
  });

  it('con la aprobación apagada cada texto sale una sola vez', async () => {
    e.politica.politica.requiereAprobacion = false;
    e.fiscal.regimen = null;

    const ajuste = await e.registrarAjuste([e.linea('-1'), e.linea('-2')]);

    expect(ajuste.estado).toBe('aprobado');
    expect(ajuste.avisos).toEqual([AVISO_SIN_DATOS_FISCALES, AVISO_APROBADO_CON_IVA_POR_SU_CAUSA]);
  });
});

describe('RechazarAjuste', () => {
  it('lo rechaza con su motivo, sin mover nada, y deja la auditoría', async () => {
    const registrado = await e.registrarAjuste([e.linea('-10')]);

    const rechazado = await e.rechazarAjuste(registrado.id, 'Ya se contó');

    expect(rechazado).toMatchObject({ estado: 'rechazado', motivoDeRechazo: 'Ya se contó' });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(1_000_000n);
    expect(e.auditoria.acciones()).toContain('inventarios.ajustes:descartar');
    await expect(e.aprobarAjuste(registrado.id)).rejects.toThrow(AjusteNoPorAprobar);
    await expect(e.rechazarAjuste(registrado.id)).rejects.toThrow(AjusteNoPorAprobar);
  });

  it('exige el motivo', async () => {
    const registrado = await e.registrarAjuste([e.linea('-10')]);

    await expect(e.rechazarAjuste(registrado.id, '  ')).rejects.toThrow();
  });
});

describe('AnularAjuste', () => {
  it('anula el documento, devuelve la existencia y deja la auditoría con cómo estaba', async () => {
    const registrado = await e.registrarAjuste([e.linea('-10')]);
    await e.aprobarAjuste(registrado.id);

    const anulado = await e.anularAjuste(registrado.id, 'Se contó mal');

    expect(anulado).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se contó mal' });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(1_000_000n);
    expect(e.publicador.nombres()).toContain('inventarios.documento_anulado');
    const anulaciones = e.auditoria.entradas.filter((entrada) => entrada.accion === 'anular');
    expect(anulaciones.map((a) => a.recurso)).toEqual(['inventarios.ajustes', 'inventarios.ajustes']);
  });

  it('solo anula uno aprobado y en un mes abierto', async () => {
    const registrado = await e.registrarAjuste([e.linea('-10')]);
    await expect(e.anularAjuste(registrado.id)).rejects.toThrow(AjusteNoAprobado);
    await e.aprobarAjuste(registrado.id);
    e.cierres.cerrados = ['2026-09-01'];

    await expect(e.anularAjuste(registrado.id)).rejects.toThrow(MesCerrado);
  });
});

describe('sobrantes (V-5)', () => {
  it('con promedio entra al promedio vigente y el evento lleva el destino del sobrante', async () => {
    const registrado = await e.registrarAjuste([e.linea('5')]);

    const aprobado = await e.aprobarAjuste(registrado.id);

    expect(aprobado.lineas[0]).toMatchObject({ costoTotal: '10.00', requiereFactura: false });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(1_050_000n);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({
      renglones: [{ causa: 'sobrante', destinoDelSobrante: 'otros_ingresos', movimientoDeOrigenId: null }],
    });
  });

  it('con PEPS entra al costo de la última entrada con costo real, no al de otro sobrante', async () => {
    const peps = new EscenarioDeAjustes();
    peps.metodoInicial.metodo = 'peps';
    await peps.registrarEntrada({ fecha: '2026-09-01' });
    await peps.registrarEntrada({ fecha: '2026-09-02', renglones: peps.compra('100', '300.00') });
    const primero = await peps.registrarAjuste([peps.linea('10')]);
    await peps.aprobarAjuste(primero.id);

    const segundo = await peps.registrarAjuste([peps.linea('10')], { fecha: '2026-09-06' });
    const aprobado = await peps.aprobarAjuste(segundo.id);

    expect((await peps.ajustes.obtener(primero.id)).lineas[0]!.costoTotal).toBe('30.00');
    expect(aprobado.lineas[0]!.costoTotal).toBe('30.00');
  });

  it('sin ninguna entrada de referencia pide el costo a mano, y con él lo aprueba', async () => {
    const vacio = new EscenarioDeAjustes();
    const sinCosto = await vacio.registrarAjuste([vacio.linea('5')]);
    await expect(vacio.aprobarAjuste(sinCosto.id)).rejects.toThrow(CostoManualRequerido);

    const conCosto = await vacio.registrarAjuste([vacio.linea('5', { costoTotal: '7.50' })]);
    const aprobado = await vacio.aprobarAjuste(conCosto.id);

    expect(aprobado.lineas[0]!.costoTotal).toBe('7.50');
  });

  it('con referencia el costo escrito no se guarda ni se muestra mientras espera (3C4)', async () => {
    const registrado = await e.registrarAjuste([e.linea('5', { costoTotal: '0.50' })]);

    expect(registrado.lineas[0]!.costoTotal).toBeNull();
    expect((await e.aprobarAjuste(registrado.id)).lineas[0]!.costoTotal).toBe('10.00');
  });

  it('sin el permiso de costos las líneas del ajuste no llevan montos', async () => {
    const registrado = await e.registrarAjuste([e.linea('5')]);
    await e.aprobarAjuste(registrado.id);

    const visto = await new (await import('./obtener-y-listar-ajustes.js')).ObtenerAjuste(
      e.dependenciasDeAjustes,
    ).ejecutar(e.operador, registrado.id, { verCostos: false, veTodasLasBodegas: true });

    expect(visto.lineas[0]!.costoTotal).toBeNull();
  });
});
