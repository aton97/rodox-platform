import { UserMinus } from "lucide-react";
import { CenteredModal } from "@/components/ui/centered-modal";

type Props = {
  action: (formData: FormData) => Promise<void>;
  fields: Record<string, string>;
  title: string;
  description: string;
  note: string;
};

export function WithdrawModal({ action, fields, title, description, note }: Props) {
  return <div className="admin-withdraw"><CenteredModal triggerLabel="Retirar" triggerIcon={<UserMinus/>} title={title} description={description} closeLabel="Cerrar confirmación de retiro" headerIcon={<UserMinus/>}>
    <form className="teacher-modal-form admin-group-modal-form" action={action}>
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value}/>)}
      <p className="teacher-modal-form__wide admin-form-note">{note}</p>
      <footer><button type="button" data-modal-close className="button button--secondary">Cancelar</button><button className="button" type="submit"><UserMinus/>Confirmar retiro</button></footer>
    </form>
  </CenteredModal></div>;
}
