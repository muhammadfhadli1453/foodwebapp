export type NutritionLabelData = {
  foodName: string;
  servingSize: string;
  calories: number;
  totalFatG: string;
  saturatedFatG: string;
  transFatG: string;
  cholesterolMg: string;
  sodiumMg: string;
  totalCarbsG: string;
  dietaryFiberG: string;
  totalSugarsG: string;
  addedSugarsG: string;
  proteinG: string;
  vitaminDMcg: string;
  calciumMg: string;
  ironMg: string;
  potassiumMg: string;
};

type NutritionLabelProps = {
  label: NutritionLabelData;
};

function formatAmount(value: string, unit = "g") {
  const num = Number(value);
  return Number.isFinite(num) ? `${num}${unit}` : value;
}

export function NutritionLabel({ label }: NutritionLabelProps) {
  return (
    <div className="w-full max-w-xs border-2 border-black bg-white p-3 font-sans text-black">
      <h3 className="border-b-8 border-black pb-1 text-3xl font-extrabold leading-none">
        Nutrition Facts
      </h3>
      <p className="mt-1 border-b border-black pb-1 text-sm">
        {label.servingSize}
      </p>
      <div className="flex items-end justify-between border-b-4 border-black py-1">
        <span className="text-sm font-bold">Calories</span>
        <span className="text-3xl font-extrabold leading-none">
          {label.calories}
        </span>
      </div>
      <p className="border-b border-black py-1 text-right text-xs font-bold">
        % Daily Value*
      </p>
      <div className="space-y-0 text-sm">
        <Row
          label="Total Fat"
          value={formatAmount(label.totalFatG)}
          bold
          border="border-b border-black"
        />
        <Row
          label="Saturated Fat"
          value={formatAmount(label.saturatedFatG)}
          indent
          border="border-b border-zinc-400"
        />
        <Row
          label="Trans Fat"
          value={formatAmount(label.transFatG)}
          indent
          border="border-b border-black"
        />
        <Row
          label="Cholesterol"
          value={formatAmount(label.cholesterolMg, "mg")}
          bold
          border="border-b border-black"
        />
        <Row
          label="Sodium"
          value={formatAmount(label.sodiumMg, "mg")}
          bold
          border="border-b border-black"
        />
        <Row
          label="Total Carbohydrate"
          value={formatAmount(label.totalCarbsG)}
          bold
          border="border-b border-black"
        />
        <Row
          label="Dietary Fiber"
          value={formatAmount(label.dietaryFiberG)}
          indent
          border="border-b border-zinc-400"
        />
        <Row
          label="Total Sugars"
          value={formatAmount(label.totalSugarsG)}
          indent
          border="border-b border-zinc-400"
        />
        <Row
          label="Added Sugars"
          value={formatAmount(label.addedSugarsG)}
          indent
          border="border-b border-black"
        />
        <Row
          label="Protein"
          value={formatAmount(label.proteinG)}
          bold
          border="border-b-8 border-black"
        />
        <Row
          label="Vitamin D"
          value={formatAmount(label.vitaminDMcg, "mcg")}
          border="border-b border-zinc-400"
        />
        <Row
          label="Calcium"
          value={formatAmount(label.calciumMg, "mg")}
          border="border-b border-zinc-400"
        />
        <Row
          label="Iron"
          value={formatAmount(label.ironMg, "mg")}
          border="border-b border-zinc-400"
        />
        <Row label="Potassium" value={formatAmount(label.potassiumMg, "mg")} />
      </div>
      <p className="mt-2 text-[10px] leading-tight text-zinc-700">
        * Percent Daily Values are based on a 2,000 calorie diet.
      </p>
      <p className="mt-2 text-xs font-medium text-zinc-800">{label.foodName}</p>
    </div>
  );
}

function Row({
  label,
  value,
  bold = false,
  indent = false,
  border = "",
}: {
  label: string;
  value: string;
  bold?: boolean;
  indent?: boolean;
  border?: string;
}) {
  return (
    <div className={`flex justify-between py-0.5 ${border}`}>
      <span className={`${bold ? "font-bold" : ""} ${indent ? "pl-4" : ""}`}>
        {label} {value}
      </span>
    </div>
  );
}
