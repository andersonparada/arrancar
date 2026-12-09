import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import type { CuentaDePrueba } from './escenarios.js';

export const RUTA_DE_APLICACIONES = '/api/ganaderia/aplicaciones';
export const RUTA_DE_ANIMALES = '/api/ganaderia/animales';

/** Lo que las pruebas de sanidad por API hacen una y otra vez con una cuenta y una finca. */
export class AyudantesDeSanidad {
  /** El producto con retiro (3 días de leche y 28 de carne) que usa `aplicar` por omisión. */
  productoId = '';
  private contador = 0;

  constructor(
    readonly cuenta: CuentaDePrueba,
    readonly localidadId: string,
  ) {}

  async crearProducto(cambios: Record<string, unknown>): Promise<string> {
    const datos = { tipo: 'desparasitante', diasDeRetiroDeLeche: 3, diasDeRetiroDeCarne: 28, ...cambios };
    const creado = await this.cuenta.propietario.post('/api/ganaderia/productos-sanitarios', datos);
    expect(creado.estado).toBe(201);
    return creado.cuerpo.id as string;
  }

  async nuevoAnimal(cambios: Record<string, unknown> = {}): Promise<string> {
    const alta = {
      arete: `SA${this.cuenta.empresaId.slice(0, 4)}${++this.contador}`,
      especie: 'bovino',
      sexo: 'hembra',
      proposito: 'cria',
      categoria: 'vaca',
      fechaDeNacimiento: '2022-03-01',
      fechaDeAlta: '2026-09-01',
      localidadId: this.localidadId,
      fierroAjeno: 'Fierro X',
      ...cambios,
    };
    const creado = await this.cuenta.propietario.post(RUTA_DE_ANIMALES, alta);
    expect(creado.estado).toBe(201);
    return creado.cuerpo.animal.id as string;
  }

  aplicacion(animalId: string, cambios: Record<string, unknown> = {}) {
    return { animalId, fecha: '2026-10-01', productoId: this.productoId, ...cambios };
  }

  async aplicar(animalId: string, cambios: Record<string, unknown> = {}): Promise<string> {
    const creada = await this.cuenta.propietario.post(RUTA_DE_APLICACIONES, this.aplicacion(animalId, cambios));
    expect(creada.estado).toBe(201);
    return creada.cuerpo.aplicacion.id as string;
  }

  async abrirJornada(): Promise<string> {
    const { localidadId } = this;
    const datos = { fecha: '2026-10-01', localidadId, actividad: 'sanidad', responsable: 'Don Pedro' };
    return (await this.cuenta.propietario.post('/api/ganaderia/jornadas', datos)).cuerpo.id as string;
  }
}

/** Las entradas de auditoría de un registro, leídas como propietario (sin RLS). */
export const auditadas = (recurso: string, accion: string, registroId: string) =>
  comoPropietario(`select 1 from core.auditoria where recurso = $1 and accion = $2 and registro_id = $3`, [
    recurso,
    accion,
    registroId,
  ]);

/** Hace que la aplicación parezca haber descargado inventario (lo hará GAN-10). */
export const simularDescarga = (id: string) =>
  comoPropietario(
    `update ganaderia.aplicaciones set documento_de_inventario_id = gen_random_uuid() where id = $1 returning id`,
    [id],
  );
