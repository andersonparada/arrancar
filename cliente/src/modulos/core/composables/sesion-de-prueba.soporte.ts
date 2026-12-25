import { createPinia, setActivePinia } from 'pinia';
import { vi } from 'vitest';
import { usarSesion } from '../almacenes/sesion';
import { apiSesion, type ResumenSesion } from '../servicios/sesion.api';
import { resumenDePrueba } from './guia-de-inicio.soporte';

/** Deja cargada en un almacén nuevo una sesión con esos módulos, permisos y configuración. */
export async function sesionDePrueba(extra: Partial<ResumenSesion>): Promise<void> {
  setActivePinia(createPinia());
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue(resumenDePrueba(extra));
  await usarSesion().cargar();
}
