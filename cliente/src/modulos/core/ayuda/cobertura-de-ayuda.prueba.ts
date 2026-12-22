import { describe, expect, it } from 'vitest';
import { AYUDA_CORE, CAMPOS_CORE, VACIOS_CORE } from '../ayuda';
import { AYUDA_EMPRESAS, CAMPOS_EMPRESAS, VACIOS_EMPRESAS } from '../../empresas/ayuda';
import { moduloEmpresas } from '../../empresas/modulo';
import { moduloLibroDeCompras } from '../../libro-de-compras/modulo';
import { moduloCore } from '../modulo';
import type { AyudaDePantalla } from '../tipos';
import { esRutaInterna } from './ayuda-de-pantalla';

const paginasDeCore = import.meta.glob<string>('../paginas/*.vue', { query: '?raw', import: 'default', eager: true });
const paginasDeEmpresas = import.meta.glob<string>('../../empresas/paginas/*.vue', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Pantallas de soporte y de configuración: su ayuda llega con los pasos de su grupo (AY-9 y AY-7c). */
const SIN_AYUDA_POR_AHORA = [
  'ConfiguracionCuenta.vue',
  'CorreosEnviados.vue',
  'PlataformaApariencia.vue',
  'PlataformaBitacora.vue',
  'PlataformaCorreo.vue',
  'PlataformaCuentas.vue',
  'PlataformaMonedas.vue',
  'PlataformaTiposDeCambio.vue',
];

/** Páginas que por diseño no llevan encabezado de pantalla (entrada, inicio y aviso de falta de permiso). */
const SIN_ENCABEZADO = ['IniciarSesion.vue', 'PanelInicio.vue', 'SinPermiso.vue'];

/** Las etiquetas `<EncabezadoPagina …>` de una página, completas (sin cortar en un `>` dentro de comillas). */
function etiquetasDeEncabezado(fuente: string): string[] {
  const etiquetas: string[] = [];
  let desde = fuente.indexOf('<EncabezadoPagina');
  while (desde !== -1) {
    let comilla = '';
    let fin = desde;
    for (; fin < fuente.length; fin++) {
      const letra = fuente[fin];
      if (comilla) comilla = letra === comilla ? '' : comilla;
      else if (letra === '"' || letra === "'") comilla = letra;
      else if (letra === '>') break;
    }
    etiquetas.push(fuente.slice(desde, fin + 1));
    desde = fuente.indexOf('<EncabezadoPagina', fin);
  }
  return etiquetas;
}

const porArchivo = (paginas: Record<string, string>) =>
  Object.entries(paginas).map(([ruta, fuente]) => ({ archivo: ruta.split('/').pop() ?? ruta, fuente }));

describe('cobertura de la ayuda en las pantallas', () => {
  for (const { archivo, fuente } of [...porArchivo(paginasDeCore), ...porArchivo(paginasDeEmpresas)]) {
    if (SIN_AYUDA_POR_AHORA.includes(archivo)) continue;
    it(`${archivo}: cada encabezado recibe «ayuda»`, () => {
      const etiquetas = etiquetasDeEncabezado(fuente);
      if (!SIN_ENCABEZADO.includes(archivo)) expect(etiquetas.length).toBeGreaterThan(0);
      for (const etiqueta of etiquetas) expect(etiqueta).toMatch(/:ayuda="/);
    });
  }

  it('encuentra las páginas (la prueba no queda vacía)', () => {
    expect(Object.keys(paginasDeCore).length).toBeGreaterThan(10);
    expect(Object.keys(paginasDeEmpresas).length).toBeGreaterThan(8);
  });
});

const TODAS: [string, AyudaDePantalla][] = [...Object.entries(AYUDA_CORE), ...Object.entries(AYUDA_EMPRESAS)];
const rutasDeLasPantallas = [...moduloCore.rutas, ...moduloEmpresas.rutas];
const rutasDeLaApp = rutasDeLasPantallas.map((ruta) => ruta.path);
const permisosDeLasRutas = rutasDeLasPantallas.flatMap((ruta) => (ruta.meta?.permiso ? [ruta.meta.permiso] : []));

describe('textos de ayuda', () => {
  it.each(TODAS)('%s: dice para qué sirve y no pasa de seis pasos', (_nombre, ayuda) => {
    expect(ayuda.para.length).toBeGreaterThan(20);
    expect((ayuda.pasos ?? []).length).toBeLessThanOrEqual(6);
  });

  it.each(TODAS)('%s: sus requisitos llevan solo rutas internas que existen', (_nombre, ayuda) => {
    for (const requisito of ayuda.antes ?? []) {
      if (!requisito.ruta) continue;
      expect(esRutaInterna(requisito.ruta)).toBe(true);
      expect(rutasDeLaApp).toContain(requisito.ruta);
      expect(requisito.permiso).toBeTruthy();
      expect(permisosDeLasRutas).toContain(requisito.permiso);
    }
  });

  it('los vacíos ofrecen una acción o dicen que no la hay', () => {
    for (const vacio of [...Object.values(VACIOS_CORE), ...Object.values(VACIOS_EMPRESAS)]) {
      expect(vacio.titulo).toMatch(/^Todavía no /);
      expect(vacio.descripcion.length).toBeGreaterThan(10);
    }
  });

  it('el NIT de la empresa no habla de «CF» (eso es solo de compradores consumidores finales)', () => {
    expect(CAMPOS_EMPRESAS.nit).not.toMatch(/\bCF\b/);
    expect(CAMPOS_EMPRESAS.fechaDeInicio.texto).not.toMatch(/\bCF\b/);
  });

  it('las ayudas de campo no están vacías', () => {
    expect(CAMPOS_CORE.contrasenaInicial).toContain('botón de la llave');
    for (const frase of ['que verá junto a su nombre', 'en el celular, abra primero el menú']) {
      expect(CAMPOS_CORE.contrasenaInicial).toContain(frase);
      expect(AYUDA_CORE.usuarios.pasos.join(' ')).toContain(frase);
    }
    expect(CAMPOS_CORE.contrasenaInicial).not.toContain('Mi contraseña');
    expect(AYUDA_CORE.usuarios.pasos.join(' ')).toContain('botón de la llave que verá junto a su nombre');
    expect(AYUDA_CORE.usuarios.pasos.join(' ')).not.toContain('Mi contraseña');
    expect(CAMPOS_CORE.entregaDeContrasenaAjena).toContain('pídale que la cambie al entrar');
    expect(CAMPOS_EMPRESAS.nombreORazonSocial.donde).toContain('Agencia Virtual SAT');
  });
});

describe('pasos de la guía «Primeros pasos»', () => {
  const modulos = [moduloCore, moduloEmpresas, moduloLibroDeCompras];
  const pasos = modulos.flatMap((modulo) => modulo.primerosPasos ?? []);
  const rutas = modulos.flatMap((modulo) => modulo.rutas);

  it('no repite claves ni claves del servidor entre pasos', () => {
    const claves = pasos.map((paso) => paso.clave);
    expect(new Set(claves).size).toBe(claves.length);
    const delServidor = pasos.flatMap((paso) => paso.clavesDelServidor ?? []);
    expect(new Set(delServidor).size).toBe(delServidor.length);
  });

  it('cada paso lleva una ruta interna que existe y pide el permiso de esa ruta', () => {
    for (const paso of pasos.filter((p) => p.ruta)) {
      expect(esRutaInterna(paso.ruta)).toBe(true);
      const ruta = rutas.find((r) => r.path === paso.ruta?.replace(':empresaActiva', ':empresaId'));
      expect(ruta, paso.clave).toBeDefined();
      if (ruta?.meta?.permiso) expect(paso.permisos, paso.clave).toContain(ruta.meta.permiso);
    }
  });

  it('un paso con casilla lleva a una pantalla, uno informativo no tiene claves y un aviso tiene una del servidor', () => {
    for (const paso of pasos) {
      if (paso.tipo === 'informativo') expect(paso.clavesDelServidor).toBeUndefined();
      else if (paso.tipo === 'aviso') expect(paso.clavesDelServidor).toHaveLength(1);
      else expect(paso.ruta, paso.clave).toBeDefined();
    }
  });

  it('el orden de la guía sigue el diseño: datos, fiscales, fecha, roles, localidades, usuarios, módulos', () => {
    const ordenadas = [...pasos].sort((a, b) => a.orden - b.orden).map((paso) => paso.clave);
    expect(ordenadas).toEqual([
      'empresas.datos',
      'empresas.sin-regimen-fiscal', // nunca sale junto con los datos fiscales (uno exige Libro de compras apagado)
      'libro-de-compras.datos-fiscales',
      'libro-de-compras.regimen-vigente',
      'empresas.fecha-de-inicio',
      'core.roles',
      'empresas.localidades',
      'core.usuarios',
      'core.modulos-y-ajustes',
    ]);
  });

  it('los textos no usan claves técnicas de permisos', () => {
    for (const paso of pasos)
      expect(`${paso.titulo} ${paso.porQue}`).not.toMatch(/\b[a-z-]+\.[a-z-]+\.(ver|crear|editar)\b/);
  });
});
