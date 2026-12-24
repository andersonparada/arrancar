/**
 * Ciclos cosechados con un contrato de renta en porcentaje (20 %), para probar de qué producto, a qué precio y contra
 * qué renta se cierra: una milpa con maíz para Grano, silo para Silo y frijol sin destino; una revuelta; y tabaco.
 */
import { expect } from 'vitest';
import { crearArticuloDe, crearReferencias } from '../cultivos.soporte.js';
import type { EntornoApi } from './entorno-api.js';
import { crearParcelaSembrable, cuerpoDeCiclo, RUTA_DE_CICLOS } from './escenario-de-ciclos.js';
import { armarEscenarioDeAsignaciones, propietarioDe, RUTA_DE_ASIGNACIONES } from './escenario-de-asignaciones.js';
import { crearTerceroDePrueba, cuerpoDeContrato, RUTA_DE_CONTRATOS } from './escenario-de-contratos.js';
import { crearBodega } from './escenario-de-kardex.js';
import { CONDICIONES_EN_ESPECIE, cuerpoDeRentaDe } from './escenario-de-renta-en-especie.js';

export const PORCENTAJE = 'cultivos.renta_en_especie.porcentaje';
export const DISTINTO = 'cultivos.renta_en_especie.articulo_distinto';
export const PRECIOS = { MAIZ: '175.00', SILO: '450.00', FRIJOL: '300.00', TABACO: '900.00' } as const;
export type Codigo = keyof typeof PRECIOS;

export interface ProductoDePrueba {
  codigo: Codigo;
  papel?: string;
  destinoId?: string | null;
  precio?: string | null;
}

export interface Siembra {
  cultivoId: string;
  destinoId?: string | null;
  /** Producto, cantidad y fecha de cada cosecha. */
  cosechas: [Codigo, string, string?][];
  /** El artículo del contrato; nulo si no tiene. */
  pactado: Codigo | null;
  desde?: string;
}

export async function armarRentaAlCerrar(entorno: EntornoApi, usuario: string) {
  const e = await armarEscenarioDeAsignaciones(entorno, usuario);
  const propietario = propietarioDe(e);
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const contraparteId = await crearTerceroDePrueba(propietario, 'Julio Pérez, S. A.');
  // Listar los destinos siembra los catálogos iniciales, entre ellos el rubro «Arrendamiento» de la renta del cierre.
  await propietario.get('/api/cultivos/destinos');
  const articulo = {} as Record<Codigo, string>;
  let contador = 0;

  for (const codigo of Object.keys(PRECIOS) as Codigo[])
    articulo[codigo] = await crearArticuloDe(e.siembras.cuenta, referencias, {
      ...{ codigo, nombre: codigo, tipoDeInventario: 'producto_terminado', manejaLotes: true },
    });

  async function creado(ruta: string, cuerpo: Record<string, unknown>): Promise<string> {
    const respuesta = await propietario.post(ruta, cuerpo);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return respuesta.cuerpo.id as string;
  }

  async function fijar(clave: string, valor: string): Promise<void> {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
    const cuerpo = { nivel: 'empresa', valor, motivo: 'Prueba' };
    const respuesta = await entorno.soporte.put(`/api/configuracion/${clave}`, cuerpo);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
  }

  async function restablecer(): Promise<void> {
    for (const clave of [PORCENTAJE, DISTINTO])
      await entorno.soporte.delete(`/api/configuracion/${clave}?nivel=empresa&motivo=Limpieza`);
  }

  async function guardarProductos(cultivoId: string, productos: ProductoDePrueba[]): Promise<void> {
    const respuesta = await propietario.put(`/api/cultivos/cultivos/${cultivoId}/productos`, {
      productos: productos.map(({ codigo, papel = 'principal', destinoId = null, precio = PRECIOS[codigo] }) => ({
        ...{ articuloId: articulo[codigo], papel, destinoId, cuentaEnProduccion: papel !== 'subproducto' },
        precioDeReferencia: precio,
      })),
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  }

  async function cultivoCon(nombre: string, productos: ProductoDePrueba[]): Promise<string> {
    const id = await creado('/api/cultivos/cultivos', { nombre, clase: 'anual', diasDeCiclo: 120, activo: true });
    await guardarProductos(id, productos);
    return id;
  }

  async function destino(nombre: string): Promise<string> {
    const destinos = (await propietario.get('/api/cultivos/destinos')).cuerpo as { id: string; nombre: string }[];
    const existente = destinos.find((uno) => uno.nombre === nombre);
    return existente?.id ?? (await creado('/api/cultivos/destinos', { nombre, activo: true }));
  }

  const parcela = () => crearParcelaSembrable(e.siembras, { codigo: `RP-${(contador += 1)}`, uso: 'cultivo_anual' });

  /** El contrato del 20 % sobre esas parcelas. */
  async function contratar(parcelaIds: string[], { pactado, desde = '2026-01-01' }: Partial<Siembra>) {
    const base = { localidadId: e.siembras.localidadId, contraparteId, parcelaIds };
    const respuesta = await propietario.post(
      RUTA_DE_CONTRATOS,
      cuerpoDeContrato(base, {
        ...CONDICIONES_EN_ESPECIE,
        ...{ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha', porcentajeDeCosecha: '20' },
        ...{ cantidadPorPeriodo: null, unidadDeEspecie: null, fechaDeInicio: desde },
        articuloId: pactado ? articulo[pactado] : null,
      }),
    );
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return { contratoId: respuesta.cuerpo.id as string, numero: respuesta.cuerpo.numero as number };
  }

  const cosechar = (cicloId: string, codigo: Codigo, [cantidad, fecha = '2026-06-15']: [string, string?]) =>
    creado('/api/cultivos/cosechas', {
      ...{ cicloId, fecha, bodegaId },
      renglones: [{ articuloId: articulo[codigo], cantidad, metodoDeMedicion: 'bascula' }],
    });

  /** Un ciclo en esa parcela, con sus cosechas. */
  async function cicloEn(parcelaId: string, { cultivoId, destinoId = null, cosechas }: Omit<Siembra, 'pactado'>) {
    const ciclo = { codigo: `RPC-${(contador += 1)}`, cultivoId, destinoId };
    const cicloId = await creado(RUTA_DE_CICLOS, cuerpoDeCiclo(e.siembras, parcelaId, ciclo));
    const cosechaIds: string[] = [];
    for (const [codigo, cantidad, fecha] of cosechas)
      cosechaIds.push(await cosechar(cicloId, codigo, [cantidad, fecha]));
    return { cicloId, cosechaIds };
  }

  /** Un ciclo cosechado en una parcela nueva con su contrato. */
  async function sembrar(siembra: Siembra) {
    const parcelaId = await parcela();
    const contrato = await contratar([parcelaId], siembra);
    return { ...(await cicloEn(parcelaId, siembra)), ...contrato };
  }

  async function proponer(cicloId: string, ajustesDeRenta: Record<string, unknown>[] = []) {
    const propuesta = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, { ajustesDeRenta });
    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    return propuesta.cuerpo as { ajustesDeRenta: Record<string, unknown>[]; avisos: { mensaje: string }[] };
  }

  const cerrar = (cicloId: string, ajustesDeRenta: Record<string, unknown>[] = []) =>
    propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { ajustesDeRenta });

  const reabrir = (cicloId: string) =>
    propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltó una boleta' });

  const devengar = (datos: { cicloId: string; contratoId: string }, codigo: Codigo, extra = {}) =>
    propietario.post(
      `${RUTA_DE_ASIGNACIONES}/renta-en-especie`,
      cuerpoDeRentaDe(e, { ...datos, articuloId: articulo[codigo], mes: '2026-06-01' }, { cantidad: '1', ...extra }),
    );

  const delArticulo = (codigo: Codigo, cantidad: string, extra: Record<string, unknown> = {}) => ({
    articuloId: articulo[codigo],
    cantidad,
    ...extra,
  });

  return {
    ...{ e, propietario, articulo, bodegaId, contraparteId, creado, fijar, restablecer, guardarProductos },
    ...{ cultivoCon, destino, parcela, contratar, cosechar, cicloEn, sembrar, proponer, cerrar, reabrir },
    ...{ devengar, delArticulo },
  };
}

export type RentaAlCerrar = Awaited<ReturnType<typeof armarRentaAlCerrar>>;

/** Los avisos de una respuesta, en un solo texto. */
export const mensajesDe = (cuerpo: { avisos: { mensaje: string }[] }) =>
  cuerpo.avisos.map(({ mensaje }) => mensaje).join('\n');
