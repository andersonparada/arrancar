import { mismoLugar } from './lugar-del-dia';
import type { DiaEnEdicion, TarjetaEnEdicion } from './tipos-del-dia';

/**
 * El borrador guarda lo que se mandaría, así que de un día guardado faltan dos cosas: lo que repartió el servidor de un
 * total que no cambió, y lo de quien ya está en una planilla, que manda sobre lo escrito.
 */
export function sobreLasGuardadas(escritas: TarjetaEnEdicion[], base: DiaEnEdicion): TarjetaEnEdicion[] {
  const bloqueadas = new Set(base.personas.filter((p) => p.candado !== null).map((p) => p.ref));
  const libres = [...base.tarjetas];
  const tomar = (tarjeta: TarjetaEnEdicion) => {
    const deLaForma = libres.filter((g) => g.formaDeLaborId === tarjeta.formaDeLaborId);
    const delLugar = (g: TarjetaEnEdicion) => mismoLugar(g, tarjeta);
    const par = deLaForma.find(delLugar) ?? deLaForma[0];
    if (par) libres.splice(libres.indexOf(par), 1);
    return par;
  };
  const unidas = escritas.map((t) => unida(t, tomar(t), bloqueadas));
  const perdidas = libres.filter((g) => g.renglones.some((r) => bloqueadas.has(r.ref)));
  const solas = perdidas.map((g) => ({ ...g, renglones: g.renglones.filter((r) => bloqueadas.has(r.ref)) }));
  return [...unidas, ...solas].map((t, i) => ({ ...t, clave: i + 1 }));
}

const mismaGente = (a: TarjetaEnEdicion, b: TarjetaEnEdicion): boolean =>
  a.renglones.length === b.renglones.length && a.renglones.every((r) => b.renglones.some((o) => o.ref === r.ref));

const mismoReparto = (escrita: TarjetaEnEdicion, guardada: TarjetaEnEdicion): boolean =>
  escrita.modo === 'total_del_grupo' &&
  guardada.modo === 'total_del_grupo' &&
  Number(escrita.total) === Number(guardada.total) &&
  mismaGente(escrita, guardada);

function unida(
  escrita: TarjetaEnEdicion,
  guardada: TarjetaEnEdicion | undefined,
  bloqueadas: ReadonlySet<string>,
): TarjetaEnEdicion {
  if (!guardada) return { ...escrita, renglones: escrita.renglones.filter((r) => !bloqueadas.has(r.ref)) };
  const intactos = guardada.renglones.filter((r) => bloqueadas.has(r.ref));
  const renglones = [...escrita.renglones.filter((r) => !bloqueadas.has(r.ref)), ...intactos];
  // Con alguien en una planilla, la labor, su lugar y su total no se mueven (igual que en la pantalla).
  const tarjeta = intactos.length ? { ...guardada, renglones } : { ...escrita, renglones };
  if (!mismoReparto(tarjeta, guardada)) return tarjeta;
  const repartido = new Map(guardada.renglones.map((r) => [r.ref, r.cantidad]));
  return { ...tarjeta, renglones: renglones.map((r) => ({ ...r, cantidad: repartido.get(r.ref) ?? r.cantidad })) };
}
