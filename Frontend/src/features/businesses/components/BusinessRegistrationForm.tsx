import { Input } from "@/components/ui/Input";

export type RegistrationBusiness = {
  name: string;
  registrationNumber: string;
  tinNumber: string;
  phone: string;
  email: string;
  address: string;
  country: string;
};
export function BusinessRegistrationForm({
  value,
  onChange,
}: {
  value: RegistrationBusiness;
  onChange: (value: RegistrationBusiness) => void;
}) {
  const field = (key: keyof RegistrationBusiness) => ({
    value: value[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      onChange({ ...value, [key]: event.target.value }),
  });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input
        label="Business name"
        required
        autoComplete="organization"
        {...field("name")}
      />
      <Input
        label="Business email"
        required
        type="email"
        autoComplete="email"
        {...field("email")}
      />
      <Input
        label="Business phone"
        required
        autoComplete="tel"
        {...field("phone")}
      />
      <Input label="Registration number" {...field("registrationNumber")} />
      <Input label="TIN number" {...field("tinNumber")} />
      <Input label="Country" required {...field("country")} />
      <Input
        label="Business address"
        required
        containerClassName="sm:col-span-2"
        {...field("address")}
      />
    </div>
  );
}
