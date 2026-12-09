import type { FichaDeAnimal } from '../../servicios/animales.api';
import {
  MOTIVOS_DE_IDENTIFICACION,
  NOMBRES_DE_MOTIVO_DE_CATEGORIA,
  NOMBRES_DE_MOTIVO_DE_PROPIEDAD,
  NOMBRES_DE_ORIGEN,
  NOMBRES_DE_PROPIEDAD,
  NOMBRES_DE_PROPOSITO,
  nombreDeCategoria,
} from './textos-de-animales';

export type TipoDeEvento = 'alta' | 'categoria' | 'ubicacion' | 'propiedad' | 'fierro' | 'identificacion';

/** Un hecho de la vida del animal, ya redactado: la línea de tiempo los junta de todos los historiales. */
export interface EventoDelAnimal {
  id: string;
  fecha: string;
  tipo: TipoDeEvento;
  titulo: string;
  detalle: string | null;
}

/** Con el mismo día, primero lo que ocurre antes en la vida del animal (el alta) y al final lo corregido. */
const ORDEN_DEL_DIA: Record<TipoDeEvento, number> = {
  alta: 0,
  categoria: 1,
  ubicacion: 2,
  propiedad: 3,
  fierro: 4,
  identificacion: 5,
};

function eventosDeCategorias({ categorias }: FichaDeAnimal): EventoDelAnimal[] {
  return categorias.map((c) => ({
    id: `categoria-${c.id}`,
    fecha: c.desde,
    tipo: 'categoria',
    titulo:
      c.motivo === 'alta' ? `Categoría inicial: ${nombreDeCategoria(c.categoria)}` : nombreDeCategoria(c.categoria),
    detalle: [NOMBRES_DE_PROPOSITO[c.proposito], c.motivo === 'alta' ? null : NOMBRES_DE_MOTIVO_DE_CATEGORIA[c.motivo]]
      .filter(Boolean)
      .join(' · '),
  }));
}

function eventosDeUbicaciones({ ubicaciones }: FichaDeAnimal): EventoDelAnimal[] {
  const primera = [...ubicaciones].sort((a, b) => a.desde.localeCompare(b.desde))[0]?.id;
  return ubicaciones.map((u) => ({
    id: `ubicacion-${u.id}`,
    fecha: u.desde,
    tipo: 'ubicacion',
    titulo: u.id === primera ? 'Ubicación inicial' : 'Cambio de ubicación',
    detalle: u.parcelaNombre ? `${u.localidadNombre}, potrero ${u.parcelaNombre}` : u.localidadNombre,
  }));
}

function eventosDePropiedad({ propiedades }: FichaDeAnimal): EventoDelAnimal[] {
  return propiedades
    .filter((p) => p.motivo !== 'alta' || p.propiedad !== 'propio')
    .map((p) => ({
      id: `propiedad-${p.id}`,
      fecha: p.desde,
      tipo: 'propiedad',
      titulo: NOMBRES_DE_PROPIEDAD[p.propiedad],
      detalle: [
        p.propietario,
        p.porcentajePropio ? `${p.porcentajePropio} % de la empresa` : null,
        p.motivo === 'alta' ? null : NOMBRES_DE_MOTIVO_DE_PROPIEDAD[p.motivo],
      ]
        .filter(Boolean)
        .join(' · '),
    }));
}

function eventosDeIdentificacion({ fierros, cambiosDeIdentificacion }: FichaDeAnimal): EventoDelAnimal[] {
  const deFierros = fierros.map((f) => ({
    id: `fierro-${f.id}`,
    fecha: f.fecha,
    tipo: 'fierro' as const,
    titulo: `Fierro: ${f.fierroNombre ?? f.fierroAjeno ?? 'sin dato'}`,
    detalle: f.fierroId ? null : 'Fierro ajeno',
  }));
  const deCambios = cambiosDeIdentificacion.map((c) => ({
    id: `cambio-${c.id}`,
    fecha: c.fecha,
    tipo: 'identificacion' as const,
    titulo: `${c.campo === 'arete' ? 'Arete' : 'DIIO'}: ${c.anterior ?? 'sin número'} → ${c.nuevo ?? 'sin número'}`,
    detalle: MOTIVOS_DE_IDENTIFICACION[c.motivo],
  }));
  return [...deFierros, ...deCambios];
}

/** Todos los hechos de la vida del animal, del más reciente al más antiguo. */
export function lineaDeTiempo(ficha: FichaDeAnimal): EventoDelAnimal[] {
  const alta: EventoDelAnimal = {
    id: 'alta',
    fecha: ficha.fechaDeAlta,
    tipo: 'alta',
    titulo: 'Entró al hato',
    detalle: ficha.detalleDeOrigen
      ? `${NOMBRES_DE_ORIGEN[ficha.origen]}. ${ficha.detalleDeOrigen}`
      : NOMBRES_DE_ORIGEN[ficha.origen],
  };
  const todos = [
    alta,
    ...eventosDeCategorias(ficha),
    ...eventosDeUbicaciones(ficha),
    ...eventosDePropiedad(ficha),
    ...eventosDeIdentificacion(ficha),
  ];
  return todos.sort((a, b) => b.fecha.localeCompare(a.fecha) || ORDEN_DEL_DIA[b.tipo] - ORDEN_DEL_DIA[a.tipo]);
}
