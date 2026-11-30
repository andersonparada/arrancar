import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  BodegaEnConteo,
  ConteoConPendientes,
  ConteoEnCursoEnLaBodega,
  ConteoInvalido,
  ConteoNoEnCurso,
} from '../../../dominio/errores-de-conteo.js';
import { AjusteInvalido, AjusteNoPorAprobar } from '../../../dominio/errores-de-ajuste.js';
import { DocumentoInvalido, ElementoInactivo } from '../../../dominio/errores-de-kardex.js';
import { EscenarioDeConteos } from '../../../pruebas/escenario-de-conteos.js';
import { ARTICULO, BODEGA, OTRA_BODEGA, OTRO_ARTICULO } from '../../../pruebas/escenario-del-kardex.js';
import { notaDeLaBodega } from './obtener-y-listar-conteos.js';

let e: EscenarioDeConteos;

beforeEach(async () => {
  e = new EscenarioDeConteos();
  await e.registrarEntrada();
});

describe('AbrirConteo', () => {
  it('copia las existencias de la bodega como la teórica y bloquea la bodega por omisión', async () => {
    const conteo = await e.abrirConteo({ participantes: 'Ana y Luis' });

    expect(conteo).toMatchObject({ numero: 1, estado: 'en_curso', bloqueaLaBodega: true, participantes: 'Ana y Luis' });
    expect(conteo.lineas).toHaveLength(1);
    expect(conteo.lineas[0]).toMatchObject({ existenciaTeorica: '100.0000', contado: null });
    expect(conteo.resumen).toEqual({ esperados: 1, contados: 0, pendientes: 1, conDiferencia: 0 });
    expect(e.conteos.bodegasBloqueadas).toEqual([BODEGA]);
  });

  it('una bodega lleva un solo conteo en curso, y otra bodega puede abrir el suyo', async () => {
    await e.abrirConteo();

    await expect(e.abrirConteo()).rejects.toThrow(ConteoEnCursoEnLaBodega);
    await expect(e.abrirConteo({ bodegaId: OTRA_BODEGA })).resolves.toMatchObject({ numero: 2 });
  });

  it('en un conteo parcial copia solo la categoría elegida, y la categoría debe existir', async () => {
    await e.registrarEntrada({ renglones: e.compra('50', '100.00', OTRO_ARTICULO) });

    const parcial = await e.abrirConteo({ categoriaId: 'categoria-1' });

    expect(parcial.lineas.map((l) => l.articuloId)).toEqual([ARTICULO]);
    await e.anularConteo(parcial.id);
    await expect(e.abrirConteo({ categoriaId: 'no-existe' })).rejects.toThrow(RecursoNoEncontrado);
  });

  it('rechaza una bodega inactiva o inexistente y una fecha futura', async () => {
    e.kardex.bodegasDelCatalogo.set(OTRA_BODEGA, { id: OTRA_BODEGA, nombre: 'Secundaria', activo: false });

    await expect(e.abrirConteo({ bodegaId: OTRA_BODEGA })).rejects.toThrow(ElementoInactivo);
    await expect(e.abrirConteo({ bodegaId: 'otra' })).rejects.toThrow(RecursoNoEncontrado);
    await expect(e.abrirConteo({ fecha: '2026-12-31' })).rejects.toThrow(DocumentoInvalido);
  });

  it('con la configuración apagada la bodega no queda bloqueada, y el acta lo dice', async () => {
    e.politicaDeConteos.bloquea = false;

    const conteo = await e.abrirConteo();

    expect(conteo.bloqueaLaBodega).toBe(false);
    await expect(e.registrarSalida('10')).resolves.toBeDefined();
    expect(notaDeLaBodega(conteo)).toContain('siguió en movimiento');
    expect(notaDeLaBodega({ ...conteo, bloqueaLaBodega: true })).toContain('no admitió movimientos');
  });
});

describe('la bodega en conteo', () => {
  it('no admite entradas, salidas ni anulaciones mientras el conteo esté en curso', async () => {
    const entrada = await e.registrarEntrada();
    const conteo = await e.abrirConteo();

    await expect(e.registrarEntrada()).rejects.toThrow(BodegaEnConteo);
    await expect(e.registrarSalida('10')).rejects.toThrow(BodegaEnConteo);
    await expect(e.anular('entrada_manual', entrada.id)).rejects.toThrow(BodegaEnConteo);
    await expect(e.registrarEntrada({ bodegaId: OTRA_BODEGA })).resolves.toBeDefined();

    await e.anularConteo(conteo.id);
    await expect(e.registrarSalida('10')).resolves.toBeDefined();
  });

  it('un traslado hacia la bodega en conteo tampoco entra', async () => {
    await e.abrirConteo({ bodegaId: OTRA_BODEGA });

    await expect(e.trasladar('10')).rejects.toThrow(BodegaEnConteo);
  });
});

describe('ContarArticulo', () => {
  it('anota lo contado por id y gana la última lectura', async () => {
    const conteo = await e.abrirConteo();

    await e.contar(conteo.id, '90');
    const segunda = await e.contar(conteo.id, '95', { observacion: 'Se recontó' });

    expect(segunda.linea).toMatchObject({ contado: '95.0000', diferencia: '-5.0000', observacion: 'Se recontó' });
    expect(segunda.resumen).toEqual({ esperados: 1, contados: 1, pendientes: 0, conDiferencia: 1 });
  });

  it('cuenta por el código del artículo o el de barras y lo marca como leído por código', async () => {
    const conteo = await e.abrirConteo();

    const porCodigo = await e.contar(conteo.id, '100', { articuloId: null, codigo: 'a-1' });
    const porBarras = await e.contar(conteo.id, '100', { articuloId: null, codigo: '7401234567890' });

    expect(porCodigo.linea.leidoPorCodigo).toBe(true);
    expect(porBarras.linea.articuloId).toBe(ARTICULO);
    await expect(e.contar(conteo.id, '1', { articuloId: null, codigo: 'NADA' })).rejects.toThrow(RecursoNoEncontrado);
    await expect(e.contar(conteo.id, '1', { articuloId: null, codigo: null })).rejects.toThrow(ConteoInvalido);
  });

  it('pasa la cantidad escrita en quintales a libras', async () => {
    const conteo = await e.abrirConteo();

    const respuesta = await e.contar(conteo.id, '0.5', { unidadId: 'qq' });

    expect(respuesta.linea.contado).toBe('50.0000');
  });

  it('un artículo que no estaba en la lista se agrega con teórica cero', async () => {
    const conteo = await e.abrirConteo();

    const respuesta = await e.contar(conteo.id, '7', { articuloId: OTRO_ARTICULO });

    expect(respuesta.linea).toMatchObject({ existenciaTeorica: '0.0000', contado: '7.0000', diferencia: '7.0000' });
    expect(respuesta.resumen.esperados).toBe(2);
  });

  it('en un conteo parcial solo se cuentan artículos de su categoría', async () => {
    const conteo = await e.abrirConteo({ categoriaId: 'categoria-1' });

    await expect(e.contar(conteo.id, '7', { articuloId: OTRO_ARTICULO })).rejects.toThrow(ConteoInvalido);
  });

  it('no admite cantidades negativas ni contar un conteo que ya no está en curso', async () => {
    const conteo = await e.abrirConteo();

    await expect(e.contar(conteo.id, '-1')).rejects.toThrow(ConteoInvalido);
    await e.anularConteo(conteo.id);
    await expect(e.contar(conteo.id, '1')).rejects.toThrow(ConteoNoEnCurso);
  });

  it('cuenta con candado compartido, para que varias personas cuenten a la vez', async () => {
    const conteo = await e.abrirConteo();

    await e.contar(conteo.id, '1');

    expect(e.conteos.bloqueos.at(-1)).toEqual({ id: conteo.id, tipo: 'compartido' });
  });
});

describe('CerrarConteo', () => {
  it('con faltantes y sobrantes crea un ajuste por aprobar con origen conteo', async () => {
    await e.registrarEntrada({ renglones: e.compra('20', '60.00', OTRO_ARTICULO) });
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '90');
    await e.contar(conteo.id, '25', { articuloId: OTRO_ARTICULO });

    const cerrado = await e.cerrarConteo(conteo.id, false, 'Ana y Luis');

    expect(cerrado).toMatchObject({ estado: 'cerrado', participantes: 'Ana y Luis', ajusteNumero: 1 });
    const ajuste = await e.ajustes.obtener(cerrado.ajusteId!);
    expect(ajuste).toMatchObject({ estado: 'por_aprobar', origen: 'conteo', conteoId: conteo.id, bodegaId: BODEGA });
    expect(ajuste.lineas.map((l) => [l.articuloId, l.cantidad, l.causa])).toEqual([
      [ARTICULO, '-10.0000', 'sin_causa_exceptuada'],
      [OTRO_ARTICULO, '5.0000', 'sobrante'],
    ]);
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(1_000_000n);
  });

  it('sin diferencias no crea ajuste', async () => {
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '100');

    const cerrado = await e.cerrarConteo(conteo.id);

    expect(cerrado).toMatchObject({ estado: 'cerrado', ajusteId: null });
    expect(e.ajustes.guardados.size).toBe(0);
  });

  it('lo no contado exige confirmar y entonces cuenta como cero', async () => {
    const conteo = await e.abrirConteo();

    await expect(e.cerrarConteo(conteo.id)).rejects.toThrow(ConteoConPendientes);
    const cerrado = await e.cerrarConteo(conteo.id, true);

    const ajuste = await e.ajustes.obtener(cerrado.ajusteId!);
    expect(ajuste.lineas[0]).toMatchObject({ cantidad: '-100.0000', causa: 'sin_causa_exceptuada' });
    expect(cerrado.lineas[0]).toMatchObject({ contado: '0.0000', existenciaAlCerrar: '100.0000' });
  });

  it('sin bloqueo compara con la existencia de ahora: lo movido durante el conteo no es diferencia', async () => {
    e.politicaDeConteos.bloquea = false;
    const conteo = await e.abrirConteo();
    await e.registrarSalida('10');
    await e.contar(conteo.id, '90');

    const cerrado = await e.cerrarConteo(conteo.id);

    expect(cerrado.ajusteId).toBeNull();
    expect(cerrado.lineas[0]).toMatchObject({ existenciaTeorica: '100.0000', existenciaAlCerrar: '90.0000' });
  });

  it('un conteo cerrado ya no se cierra ni se anula, y deja de bloquear la bodega', async () => {
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '100');
    await e.cerrarConteo(conteo.id);

    await expect(e.cerrarConteo(conteo.id)).rejects.toThrow(ConteoNoEnCurso);
    await expect(e.anularConteo(conteo.id)).rejects.toThrow(ConteoNoEnCurso);
    await expect(e.registrarSalida('10')).resolves.toBeDefined();
  });

  it('cierra con candado exclusivo', async () => {
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '100');

    await e.cerrarConteo(conteo.id);

    expect(e.conteos.bloqueos.at(-1)).toEqual({ id: conteo.id, tipo: 'exclusivo' });
  });
});

describe('AnularConteo', () => {
  it('anula con motivo, deja la auditoría con lo contado y no crea ajuste', async () => {
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '90');

    const anulado = await e.anularConteo(conteo.id, 'Se contó la bodega equivocada');

    expect(anulado).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se contó la bodega equivocada' });
    expect(e.ajustes.guardados.size).toBe(0);
    expect(e.auditoria.entradas).toHaveLength(1);
    expect(e.auditoria.entradas[0]).toMatchObject({
      recurso: 'inventarios.conteos',
      accion: 'anular',
      motivo: 'Se contó la bodega equivocada',
    });
    expect(e.auditoria.entradas[0]!.anterior).toMatchObject({ resumen: { contados: 1 } });
  });

  it('exige el motivo', async () => {
    const conteo = await e.abrirConteo();

    await expect(e.anularConteo(conteo.id, '  ')).rejects.toThrow(DocumentoInvalido);
  });
});

describe('el ajuste que nace del conteo', () => {
  async function conteoConFaltante() {
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '90');
    const cerrado = await e.cerrarConteo(conteo.id);
    const ajuste = await e.ajustes.obtener(cerrado.ajusteId!);
    return { ajusteId: ajuste.id, lineaId: ajuste.lineas[0]!.id };
  }

  it('quien aprueba cambia la causa del faltante y el aprobado mueve el inventario', async () => {
    const { ajusteId, lineaId } = await conteoConFaltante();

    const corregido = await e.corregirLinea({
      ajusteId,
      lineaId,
      causa: 'robo_o_hurto',
      soporteNumero: 'Denuncia 123',
      costoTotal: null,
    });
    const aprobado = await e.aprobarAjuste(ajusteId);

    expect(corregido.lineas[0]).toMatchObject({ causa: 'robo_o_hurto', soporteNumero: 'Denuncia 123' });
    expect(aprobado.estado).toBe('aprobado');
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(900_000n);
  });

  it('el faltante solo cambia entre causas de faltante y no lleva costo escrito', async () => {
    const { ajusteId, lineaId } = await conteoConFaltante();
    const base = { ajusteId, lineaId, soporteNumero: null, costoTotal: null };

    await expect(e.corregirLinea({ ...base, causa: 'sobrante' })).rejects.toThrow(AjusteInvalido);
    await expect(e.corregirLinea({ ...base, causa: 'caso_fortuito', costoTotal: '5.00' })).rejects.toThrow(
      AjusteInvalido,
    );
  });

  it('un sobrante conserva su causa y puede llevar su costo', async () => {
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '110');
    const cerrado = await e.cerrarConteo(conteo.id);
    const ajuste = await e.ajustes.obtener(cerrado.ajusteId!);
    const base = { ajusteId: ajuste.id, lineaId: ajuste.lineas[0]!.id, soporteNumero: null };

    await expect(e.corregirLinea({ ...base, causa: 'error_de_registro', costoTotal: null })).rejects.toThrow(
      AjusteInvalido,
    );
    const corregido = await e.corregirLinea({ ...base, causa: 'sobrante', costoTotal: '25.00' });

    expect(corregido.lineas[0]).toMatchObject({ causa: 'sobrante', costoTotal: '25.00' });
  });

  it('solo se corrige un ajuste de conteo que espera aprobación', async () => {
    const manual = await e.registrarAjuste([e.linea('-5')]);
    const { ajusteId, lineaId } = await conteoConFaltante();
    const cambio = { causa: 'caso_fortuito', soporteNumero: null, costoTotal: null } as const;

    await expect(e.corregirLinea({ ...cambio, ajusteId: manual.id, lineaId: manual.lineas[0]!.id })).rejects.toThrow(
      AjusteInvalido,
    );
    await e.rechazarAjuste(ajusteId);
    await expect(e.corregirLinea({ ...cambio, ajusteId, lineaId })).rejects.toThrow(AjusteNoPorAprobar);
  });
});
