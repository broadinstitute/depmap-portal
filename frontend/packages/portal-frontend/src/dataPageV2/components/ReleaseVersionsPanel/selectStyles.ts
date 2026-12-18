import { StylesConfig } from "react-select";

export interface SelectOption {
  value: string;
  label: string;
}

const getOptionBackgroundColor = (
  isSelected: boolean,
  isFocused: boolean
): string => {
  if (isSelected) return "#2a3b68";
  if (isFocused) return "#f4f5fa";
  return "#ffffff";
};

export const getFilterSelectStyles = (
  hasValue: boolean
): StylesConfig<SelectOption, false> => ({
  container: (base) => ({
    ...base,
    width: "100%",
  }),
  control: (base, state) => ({
    ...base,
    minHeight: "42px",
    height: "42px",
    fontSize: "16px",
    fontWeight: hasValue ? 600 : 400,
    borderRadius: 0,
    backgroundColor: "#ffffff",
    borderWidth: "1px",
    borderColor: state.isFocused || hasValue ? "#2a3b68" : "#b9bec9",
    boxShadow: "none",
    "&:hover": {
      borderColor: "#2a3b68",
    },
  }),
  valueContainer: (base) => ({
    ...base,
    padding: "0 12px",
  }),
  input: (base) => ({
    ...base,
    margin: 0,
    padding: 0,
  }),
  indicatorsContainer: (base) => ({
    ...base,
    height: "39px",
  }),
  placeholder: (base) => ({
    ...base,
    color: "#5c6370",
  }),
  menu: (base) => ({
    ...base,
    borderRadius: 0,
    boxShadow: "none",
    border: "1px solid #b9bec9",
  }),
  singleValue: (base) => ({
    ...base,
    color: "#1a202c",
  }),
  option: (base, state) => ({
    ...base,
    fontSize: "13.5px",
    fontWeight: state.isSelected ? 600 : 400,
    backgroundColor: getOptionBackgroundColor(
      state.isSelected,
      state.isFocused
    ),
    color: state.isSelected ? "#ffffff" : "#2d3748",
    cursor: "pointer",
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
});
