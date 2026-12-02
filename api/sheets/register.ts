import {
  executePortalNonAnggotaApply,
  executePortalNonAnggotaLookup,
  executePortalNonAnggotaPayConfirm,
  executePortalRegister,
} from '../_sheets.js';
import {
  sendNonAnggotaCicilanEmailNotification,
  sendNonAnggotaPembiayaanEmailNotification,
} from '../_email.js';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      type?: 'memberRegister' | 'nonAnggotaApply' | 'nonAnggotaCheck' | 'nonAnggotaPayConfirm';
      spreadsheetId?: string;
      nama?: string;
      alamat?: string;
      nohp?: string;
      username?: string;
      password?: string;
      namaPemohon?: string;
      namaBarang?: string;
      hargaBarang?: number | string;
      tenor?: number | string;
      idPembiayaan?: string;
      jumlah?: number | string;
      metodeBayar?: string;
      keterangan?: string;
      appUrl?: string;
    };

    if (body?.type === 'nonAnggotaApply') {
      const result = await executePortalNonAnggotaApply(body);
      if (result.status === 200 && result.body && 'idPembiayaan' in result.body) {
        const b = result.body as {
          idPembiayaan: string;
          namaPemohon: string;
          nohp: string;
          namaBarang: string;
          hargaBarang: number;
          marginPersen: number;
          totalPembiayaan: number;
          tenor: number;
          estimasiCicilan: number;
          tanggal: string;
        };
        await sendNonAnggotaPembiayaanEmailNotification({
          ...b,
          appUrl: body.appUrl,
        }).catch(() => {});
      }
      return Response.json(result.body, { status: result.status });
    }

    if (body?.type === 'nonAnggotaCheck') {
      const result = await executePortalNonAnggotaLookup(body);
      return Response.json(result.body, { status: result.status });
    }

    if (body?.type === 'nonAnggotaPayConfirm') {
      const result = await executePortalNonAnggotaPayConfirm(body);
      if (result.status === 200 && result.body && 'idKonfirmasi' in result.body) {
        const b = result.body as {
          idKonfirmasi: string;
          idPembiayaan: string;
          namaPemohon: string;
          namaBarang: string;
          jumlah: number;
          metodeBayar: string;
          keterangan?: string;
          tanggal?: string;
        };
        await sendNonAnggotaCicilanEmailNotification({
          ...b,
          appUrl: body.appUrl,
        }).catch(() => {});
      }
      return Response.json(result.body, { status: result.status });
    }

    const result = await executePortalRegister(body);
    return Response.json(result.body, { status: result.status });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Gagal memproses pendaftaran.' },
      { status: 500 }
    );
  }
}


