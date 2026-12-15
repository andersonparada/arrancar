/**
 * Órdenes, avisos y eventos de Ganadería para los demás módulos (`docs/modulos/diseno-ganaderia.md` §9; ver
 * `mediador.contratos.ts` y `core/eventos/bus-eventos.ts`).
 *
 * Cada paso suma los suyos aquí con `declare module` (`ganaderia.animales_en_parcela` en GAN-3, y así). GAN-2 declara
 * los eventos de las altas, las reclasificaciones, los traslados y los cambios de propiedad.
 */

/**
 * Cada elemento de un evento lleva su especie y las **cabezas** (1 en la fase 1) y el `animalId` es opcional: en la
 * fase 2 el mismo evento lleva `loteId` y `cabezas` mayor que 1, así Contabilidad lee un solo formato desde el primer
 * evento (§22.4).
 */
export interface CabezasEnEvento {
  animalId?: string;
  loteId?: string;
  especie: string;
  cabezas: number;
}

export interface AnimalEnAlta extends CabezasEnEvento {
  categoria: string;
  proposito: string;
  pesoKg?: string;
}

/** Todos los eventos de Ganadería llevan `empresaId`, `localidadId` y `fecha`. */
export interface BaseDeEventoDeGanaderia {
  empresaId: string;
  localidadId: string;
  fecha: string;
}

export interface DatosDeAltaDeAnimales extends BaseDeEventoDeGanaderia {
  origen: string;
  compraId?: string;
  partoId?: string;
  animales: AnimalEnAlta[];
}

/** Los litros de un ordeño y a dónde fueron (cada uno como texto con dos decimales). */
export interface LitrosDeLecheEnEvento {
  total: string;
  entregada: string;
  aTerneros: string;
  consumoInterno: string;
  descartada: string;
  merma: string;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Cuántas cabezas y unidades animal (UA) pastoreaban en una parcela en `fecha`, para el rastrojo y el pastoreo de
     * residuos de Cultivos y para el panel. Solo cuentan las especies que pastorean. Corre en la transacción de quien
     * pregunta y respeta lo que su operador ve.
     */
    'ganaderia.animales_en_parcela': {
      datos: { parcelaId: string; fecha: string };
      respuesta: { cabezas: number; unidadesAnimal: number };
    };
  }
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Se dieron de alta animales (inventario inicial, otra alta, recibido de tercero; luego nacimientos y compras). */
    'ganaderia.animales_dados_de_alta': DatosDeAltaDeAnimales;
    /** Se anuló una compra o un parto y los animales que dio de alta salieron del hato (GAN-6 y GAN-9). */
    'ganaderia.alta_anulada': DatosDeAltaDeAnimales;
    /** Un animal cambió de categoría o de propósito en `fecha`, con su motivo. */
    'ganaderia.animal_reclasificado': BaseDeEventoDeGanaderia & {
      motivo: string;
      animales: Array<
        CabezasEnEvento & {
          categoriaAnterior: string;
          propositoAnterior: string;
          categoriaNueva: string;
          propositoNuevo: string;
        }
      >;
    };
    /** Animales cambiaron de finca o de potrero (GAN-4); `localidadId` es la de destino. */
    'ganaderia.animales_trasladados': BaseDeEventoDeGanaderia & {
      trasladoId: string;
      origen: { localidadId: string; parcelaId?: string };
      destino: { localidadId: string; parcelaId?: string };
      animales: Array<CabezasEnEvento & { categoria: string }>;
    };
    /** Se registró el ordeño de una finca (GAN-8): litros totales y por destino. */
    'ganaderia.leche_registrada': BaseDeEventoDeGanaderia & {
      ordenoId: string;
      especie: string;
      litros: LitrosDeLecheEnEvento;
    };
    /**
     * Se corrigió o se eliminó un ordeño: `anterior` dice cómo estaba (con su fecha y especie) y `nuevo` cómo quedó;
     * `nuevo` es `null` si el ordeño se eliminó.
     */
    'ganaderia.leche_corregida': BaseDeEventoDeGanaderia & {
      ordenoId: string;
      anterior: LitrosDeLecheEnEvento & { fecha: string; especie: string };
      nuevo: (LitrosDeLecheEnEvento & { especie: string }) | null;
    };
    /** La propiedad de un animal cambió (propio, de tercero, en sociedad) en `fecha`. */
    'ganaderia.propiedad_cambiada': BaseDeEventoDeGanaderia & {
      animalId: string;
      especie: string;
      cabezas: number;
      propiedadAnterior: string;
      propiedadNueva: string;
      porcentajePropio?: string;
    };
  }
}
