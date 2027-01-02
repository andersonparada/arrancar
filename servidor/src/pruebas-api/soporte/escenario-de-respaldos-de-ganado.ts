/** Ventas de ganado y los documentos de Ventas y cobros y del Libro de ventas que las respaldan. */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { prepararFacturaDelDia, type EscenarioDelDia } from '../ventas-del-dia.soporte.js';
import { P } from '../ventas-y-cobros.soporte.js';
import type { EntornoApi } from './entorno-api.js';
import { HOY } from './escenario-de-documentos.js';
import { crearLocalidadDePrueba } from './escenario-de-parcelas.js';

export const VENTAS_DE_GANADO = '/api/ganaderia/ventas';
export const CARTERA = 'cuentas-por-cobrar';
export const LIBRO_DE_VENTAS = 'libro-de-ventas';
export type Liga = Record<string, string>;

export const porLibro = (autorizacion: string) => ({ modulo: LIBRO_DE_VENTAS, referencia: autorizacion });

function animalesYVentas(e: EscenarioDelDia, fincaDeSiempre: string) {
  let contador = 0;
  const ventaDeGanado = async (localidadId = fincaDeSiempre): Promise<string> => {
    const animal = await e.cuenta.propietario.post('/api/ganaderia/animales', {
      ...{ arete: `VF${++contador}`, especie: 'bovino', sexo: 'hembra', proposito: 'cria', categoria: 'vaca' },
      ...{ fechaDeNacimiento: '2025-03-01', fechaDeAlta: '2026-02-01', localidadId, fierroAjeno: 'Fierro X' },
    });
    expect(animal.estado, JSON.stringify(animal.cuerpo)).toBe(201);
    const hecha = await e.cuenta.propietario.post(VENTAS_DE_GANADO, {
      ...{ fecha: '2026-03-01', animalIds: [animal.cuerpo.animal.id], cliente: 'Coyote Pérez' },
    });
    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
    return hecha.cuerpo.venta.id as string;
  };
  return { ventaDeGanado };
}

function documentos(e: EscenarioDelDia) {
  let facturas = 0;
  return {
    /** Una venta anotada sin factura, con la liga que la busca por su número y su fecha. */
    async ventaAnotada() {
      const { id } = await e.venta('20.00');
      const { cuerpo } = await e.dueno.get(`/api/${P}/ventas/${id}`);
      return { id, porCartera: { modulo: CARTERA, referencia: String(cuerpo.numero), fecha: HOY } };
    },
    async registrarSuFactura(ventaId: string) {
      const autorizacion = randomUUID();
      const numero = String(++facturas);
      const hecha = await e.dueno.post(`/api/${P}/ventas/${ventaId}/registrar-factura`, {
        ...{ tipoDte: 'FPEQ', serie: 'SU', numero, autorizacion, fechaDeEmision: HOY },
      });
      expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
      return { ...porLibro(autorizacion), numero: `SU-${numero}` };
    },
    async facturaDelDia(ventas: { id: string }[]) {
      const autorizacionFel = randomUUID();
      const hecha = await e.factura(`${(20 * ventas.length).toFixed(2)}`, {
        ...{ ventas, autorizacionFel, tipoDte: 'FPEQ', tipo: undefined },
      });
      expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
      return { ...porLibro(autorizacionFel), id: hecha.cuerpo.documento.id as string };
    },
  };
}

function ligas(e: EscenarioDelDia) {
  const ligar = (ganado: string, { modulo, referencia, fecha }: Liga) =>
    e.cuenta.propietario.post(`${VENTAS_DE_GANADO}/${ganado}/documento`, {
      ...{ modulo, referencia },
      ...(fecha && { fecha }),
    });
  return {
    ligar,
    async ligada(ganado: string, liga: Liga) {
      const respuesta = await ligar(ganado, liga);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    },
    async ocupado(ganado: string, liga: Liga) {
      const respuesta = await ligar(ganado, liga);
      expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('documento_de_venta_ya_ligado');
      return respuesta.cuerpo.error.mensaje as string;
    },
    async ofrecidos(ganado: string, modulo: string): Promise<string[]> {
      const ruta = `${VENTAS_DE_GANADO}/${ganado}/documentos-para-ligar?modulo=${modulo}`;
      const respuesta = await e.cuenta.propietario.get(ruta);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      return (respuesta.cuerpo.documentos as { referencia: string }[]).map((documento) => documento.referencia);
    },
  };
}

export async function prepararRespaldos(entorno: EntornoApi, nombre: string) {
  const e = await prepararFacturaDelDia(entorno, nombre, ['parcelas', 'ganaderia']);
  const finca = await crearLocalidadDePrueba(e.cuenta.propietario, 'VF-1');
  return { e, ...animalesYVentas(e, finca), ...documentos(e), ...ligas(e) };
}

export type Respaldos = Awaited<ReturnType<typeof prepararRespaldos>>;
