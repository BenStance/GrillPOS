import { Input } from "@/components/ui/Input";

export type RegistrationOwner = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
};
export function OwnerRegistrationForm({
  value,
  onChange,
}: {
  value: RegistrationOwner;
  onChange: (value: RegistrationOwner) => void;
}) {
  const field = (key: keyof RegistrationOwner) => ({
    value: value[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      onChange({ ...value, [key]: event.target.value }),
  });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input
        label="First name"
        required
        autoComplete="given-name"
        {...field("firstName")}
      />
      <Input
        label="Last name"
        required
        autoComplete="family-name"
        {...field("lastName")}
      />
      <Input
        label="Owner email"
        required
        type="email"
        autoComplete="email"
        {...field("email")}
      />
      <Input
        label="Owner phone"
        required
        autoComplete="tel"
        {...field("phone")}
      />
      <Input
        label="Password"
        required
        type="password"
        autoComplete="new-password"
        helper="10+ characters with uppercase, lowercase, number and symbol"
        {...field("password")}
      />
      <Input
        label="Confirm password"
        required
        type="password"
        autoComplete="new-password"
        {...field("confirmPassword")}
      />
    </div>
  );
}
