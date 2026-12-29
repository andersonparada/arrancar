import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSesion, type ResumenSesion } from '@/modulos/core/servicios/sesion.api';
import type { EdicionDeReceta } from '../../composables/recetas/edicion-de-receta';
import GastosDeReceta from './GastosDeReceta.vue';

const edicion = { manoDeObra: '', gastosIndirectos: '', diasDeVida: '', preparacion: '' } as EdicionDeReceta;

/** La sección tal como la recibe una empresa con esa configuración. */
async function pintar(configuracion: Record<string, unknown>): Promise<string> {
  const pinia = createPinia();
  setActivePinia(pinia);
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({ configuracion } as unknown as ResumenSesion);
  await usarSesion().cargar();
  const app = createSSRApp({ render: () => h(GastosDeReceta, { modelValue: edicion }) });
  return renderToString(app.use(pinia).directive('permiso', {}));
}

describe('sueldos y gas de la receta', () => {
  it('si no entran al costo, no se piden y se explica', async () => {
    const html = await pintar({});

    expect(html).toContain('no se suman al costo');
    expect(html).not.toContain('Sueldos de una vez');
    expect(html).not.toContain('Gas, luz y otros gastos');
    expect(html).toContain('Cómo se prepara');
  });

  it('si entran al costo, se piden', async () => {
    const html = await pintar({ 'produccion.costos.incluir_mano_de_obra': true });

    expect(html).toContain('Sueldos de una vez');
    expect(html).toContain('Gas, luz y otros gastos');
    expect(html).not.toContain('no se suman al costo');
  });
});
