import { describe, expect, it } from 'vitest';
import type { DefinicionModuloCliente, PasoDeGuia } from '../tipos';
import { ESTADO_INICIAL_DE_LA_GUIA, type EstadoDeLaGuia } from './estado-de-la-guia';
import {
  avanceComoMapa,
  hayPasosPosibles,
  juntarPasos,
  nombresDeModulosActivos,
  type EntornoDeLaGuia,
} from './juntar-pasos';

const paso = (clave: string, orden: number, extra: Partial<PasoDeGuia> = {}): PasoDeGuia => ({
  clave,
  clavesDelServidor: [clave],
  grupo: 'configurar-empresa',
  orden,
  tipo: 'automatico',
  titulo: clave,
  porQue: 'porque sí',
  ...extra,
});

const modulo = (clave: string, primerosPasos: PasoDeGuia[], titulo = clave): DefinicionModuloCliente => ({
  clave,
  rutas: [],
  menu: [{ clave, titulo, icono: {} as never, entradas: [] }],
  primerosPasos,
});

const MODULOS = [
  modulo('empresas', [
    paso('empresas.datos', 100, {
      clavesDelServidor: ['empresas.nit', 'empresas.razon-social'],
      ruta: '/empresas/:empresaActiva',
      permisos: ['empresas.ver'],
    }),
    paso('empresas.localidades', 600, { opcional: true, permisos: ['empresas.localidades.ver'] }),
  ]),
  modulo('core', [
    paso('core.roles', 400, { tipo: 'si-aplica', ruta: '/roles', permisos: ['roles.ver', 'roles.crear'] }),
    paso('core.modulos', 700, {
      tipo: 'informativo',
      clavesDelServidor: undefined,
      muestra: 'modulos-y-soporte',
    }),
  ]),
  modulo('libro-de-compras', [paso('libro.fiscal', 200, { permisos: ['empresas.ver'] })], 'Libro de compras'),
];

function entorno(cambios: Partial<EntornoDeLaGuia> = {}): EntornoDeLaGuia {
  return {
    puede: () => true,
    moduloActivo: () => true,
    empresaId: 'e-1',
    avance: avanceComoMapa([
      { clave: 'empresas.nit', hecho: true },
      { clave: 'empresas.razon-social', hecho: true },
      { clave: 'empresas.localidades', hecho: false },
      { clave: 'core.roles', hecho: false },
      { clave: 'libro.fiscal', hecho: false },
    ]),
    estado: ESTADO_INICIAL_DE_LA_GUIA,
    contacto: undefined,
    nombresDeModulos: [],
    ...cambios,
  };
}

const grupoDe = (cambios?: Partial<EntornoDeLaGuia>) => {
  const grupo = juntarPasos(MODULOS, entorno(cambios))[0];
  if (!grupo) throw new Error('La guía no apareció');
  return grupo;
};
const estados = (cambios?: Partial<EntornoDeLaGuia>) =>
  Object.fromEntries(grupoDe(cambios).pasos.map((p) => [p.clave, p.estado]));

describe('juntar los pasos de la guía', () => {
  it('ordena por «orden», junta las dos claves de NIT y razón social en una línea y cuenta el avance', () => {
    const grupo = grupoDe();
    expect(grupo.pasos.map((p) => p.clave)).toEqual([
      'empresas.datos',
      'libro.fiscal',
      'core.roles',
      'empresas.localidades',
      'core.modulos',
    ]);
    expect(grupo).toMatchObject({ titulo: 'Configurar la empresa', listos: 1, total: 3, lista: false });
  });

  it('los datos de la empresa quedan hechos solo si NIT y razón social lo están', () => {
    const avance = avanceComoMapa([
      { clave: 'empresas.nit', hecho: true },
      { clave: 'empresas.razon-social', hecho: false },
    ]);
    expect(estados({ avance })['empresas.datos']).toBe('pendiente');
  });

  it('un paso cuyas claves el servidor no devolvió queda informativo (localidades sin «ver todas» ni «crear»)', () => {
    const avance = avanceComoMapa([
      { clave: 'empresas.nit', hecho: true },
      { clave: 'empresas.razon-social', hecho: true },
    ]);
    expect(estados({ avance })['empresas.localidades']).toBe('informativo');
  });

  it('un paso que el servidor no pudo calcular se ve sin casilla y no cuenta como listo', () => {
    const avance = avanceComoMapa([{ clave: 'core.roles', hecho: null }]);
    const grupo = grupoDe({ avance });
    expect(grupo.pasos.find((p) => p.clave === 'core.roles')?.estado).toBe('desconocido');
    expect(grupo.lista).toBe(false);
  });

  it('si el avance no llegó, todos los pasos con clave quedan sin comprobar', () => {
    expect(Object.values(estados({ avance: null })).filter((e) => e === 'desconocido')).toHaveLength(4);
  });

  it('un paso omitido se ve omitido, salvo que el servidor lo dé por hecho', () => {
    const estado: EstadoDeLaGuia = { ocultos: [], omitidos: ['core.roles', 'libro.fiscal'], conocidos: [] };
    const resultado = estados({ estado });
    expect(resultado['core.roles']).toBe('omitido');
    expect(resultado['libro.fiscal']).toBe('pendiente');
    expect(estados({ estado, avance: avanceComoMapa([{ clave: 'core.roles', hecho: true }]) })['core.roles']).toBe(
      'hecho',
    );
  });

  it('el grupo se da por lista cuando todo lo que cuenta está hecho u omitido; Localidades (opcional) no cuenta', () => {
    const avance = avanceComoMapa([
      { clave: 'empresas.nit', hecho: true },
      { clave: 'empresas.razon-social', hecho: true },
      { clave: 'libro.fiscal', hecho: true },
      { clave: 'core.roles', hecho: false },
      { clave: 'empresas.localidades', hecho: false },
    ]);
    const estado: EstadoDeLaGuia = { ocultos: [], omitidos: ['core.roles'], conocidos: [] };
    expect(grupoDe({ avance, estado })).toMatchObject({ listos: 3, total: 3, lista: true });
  });

  it('solo muestra pasos de módulos activos y con todos los permisos', () => {
    const sinLibro = estados({ moduloActivo: (clave) => clave !== 'libro-de-compras' });
    expect(sinLibro).not.toHaveProperty('libro.fiscal');
    const sinCrear = estados({ puede: (permiso) => permiso !== 'roles.crear' });
    expect(sinCrear).not.toHaveProperty('core.roles');
  });

  it('quien no ve ningún paso con casilla no ve la guía, ni «Sus módulos y ajustes»', () => {
    expect(juntarPasos(MODULOS, entorno({ puede: () => false }))).toEqual([]);
    expect(hayPasosPosibles(MODULOS, { puede: () => false, moduloActivo: () => true })).toBe(false);
    expect(hayPasosPosibles(MODULOS, { puede: () => true, moduloActivo: () => true })).toBe(true);
  });

  it('con solo localidades informativas tampoco hay guía', () => {
    const soloLocalidades = MODULOS.slice(0, 1);
    const avance = avanceComoMapa([]);
    const e = entorno({ avance, puede: (permiso) => permiso === 'empresas.localidades.ver' });
    expect(juntarPasos(soloLocalidades, e)).toEqual([]);
  });

  it('con solo pasos opcionales no hay pasos posibles; con un paso con casilla más Localidades sí', () => {
    const soloLocalidades = (permiso: string) => permiso === 'empresas.localidades.ver';
    expect(hayPasosPosibles(MODULOS, { puede: soloLocalidades, moduloActivo: () => true })).toBe(false);
    const conRoles = (permiso: string) => soloLocalidades(permiso) || permiso.startsWith('roles.');
    expect(hayPasosPosibles(MODULOS, { puede: conRoles, moduloActivo: () => true })).toBe(true);
  });

  it('la ruta lleva a la empresa activa y nunca a un destino externo', () => {
    expect(grupoDe().pasos[0]?.ruta).toBe('/empresas/e-1');
    expect(grupoDe({ empresaId: null }).pasos[0]?.ruta).toBeUndefined();
    expect(grupoDe({ empresaId: 'a/../b c' }).pasos[0]?.ruta).toBe('/empresas/a%2F..%2Fb%20c');
    const externo = [modulo('core', [paso('x.externo', 1, { ruta: '//malo.example' })])];
    expect(juntarPasos(externo, entorno())[0]?.pasos[0]?.ruta).toBeUndefined();
    const otro = [modulo('core', [paso('x.otro', 1, { ruta: 'https://malo.example' })])];
    expect(juntarPasos(otro, entorno())[0]?.pasos[0]?.ruta).toBeUndefined();
  });

  it('«Sus módulos y ajustes» lista los módulos de la cuenta y dice cómo llegar a soporte', () => {
    const informativo = (cambios: Partial<EntornoDeLaGuia>) =>
      grupoDe(cambios).pasos.find((p) => p.clave === 'core.modulos')?.detalle;
    expect(informativo({ nombresDeModulos: ['Clientes', 'Bancos'], contacto: 'WhatsApp 5555-5555' })).toBe(
      'Su cuenta tiene estos módulos: Clientes, Bancos. Esto lo activa soporte. Soporte: WhatsApp 5555-5555',
    );
    expect(informativo({})).toBe('Esto lo activa soporte. Comuníquese con quien le vendió el servicio');
  });

  it('los nombres de módulos salen del menú, sin los que siempre están ni los de soporte', () => {
    const modulos = [
      ...MODULOS,
      modulo('bancos', []),
      {
        ...modulo('plataforma', []),
        menu: [{ clave: 's', titulo: 'Soporte', icono: {} as never, soloSuperacceso: true, entradas: [] }],
      },
    ];
    expect(nombresDeModulosActivos(modulos, (clave) => clave !== 'bancos')).toEqual(['Libro de compras']);
    expect(nombresDeModulosActivos(modulos, () => true)).toEqual(['Libro de compras', 'bancos']);
  });
});
