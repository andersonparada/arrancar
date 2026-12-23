import { describe, expect, it } from 'vitest';
import { EscenarioDeConteos } from '../../../pruebas/escenario-de-conteos.js';

describe('el archivo que se reemplaza en una línea de un inventario físico', () => {
  it('no se borra si otra línea lo usa', async () => {
    const e = new EscenarioDeConteos();
    await e.registrarEntrada();
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '90');
    const { ajusteId } = await e.cerrarConteo(conteo.id);
    const lineaId = (await e.ajustes.obtener(ajusteId!)).lineas[0]!.id;
    await e.subirSoporte(ajusteId!, lineaId);
    const [compartido] = [...e.soportes.guardados.keys()];
    const otro = await e.registrarAjuste([e.linea('-5')]);
    e.ajustes.guardados.get(otro.id)!.lineas[0]!.soporteArchivoId = compartido!;
    e.archivos.disponibles.set('nuevo', e.aprobador.usuarioId);

    const pedido = { causa: 'robo_o_hurto', soporteNumero: 'Denuncia 123', costoTotal: null } as const;
    await e.corregirLinea({ ...pedido, ajusteId: ajusteId!, lineaId, soporteArchivoId: 'nuevo' });

    expect(e.soportes.guardados.has(compartido!)).toBe(true);
  });
});
