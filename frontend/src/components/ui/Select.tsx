import React, { useMemo } from 'react';
import { CustomSelect, SelectOption } from './CustomSelect';

interface SelectProps {
  label?: string;
  error?: string;
  options?: SelectOption[];
  children?: React.ReactNode;
  value?: string | number | readonly string[];
  defaultValue?: string | number | readonly string[];
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  size?: 'sm' | 'md';
  className?: string;
}

function extractNodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (React.isValidElement(node)) return extractNodeText(node.props?.children);
  return '';
}

function extractOptionsFromChildren(children: React.ReactNode): SelectOption[] {
  const result: SelectOption[] = [];

  React.Children.forEach(children, (child) => {
    if (!child) return;

    if (Array.isArray(child)) {
      result.push(...extractOptionsFromChildren(child));
      return;
    }

    if (React.isValidElement(child)) {
      if (child.type === React.Fragment) {
        result.push(...extractOptionsFromChildren(child.props?.children));
        return;
      }

      if (child.type === 'option') {
        const optValue = child.props?.value !== undefined ? String(child.props.value) : extractNodeText(child.props?.children);
        const optLabel = extractNodeText(child.props?.children).trim() || optValue;
        result.push({
          label: optLabel,
          value: optValue,
          disabled: Boolean(child.props?.disabled),
        });
        return;
      }

      if (child.props?.children) {
        result.push(...extractOptionsFromChildren(child.props.children));
      }
    }
  });

  return result;
}

export const Select: React.FC<SelectProps> = ({
  label,
  error,
  options,
  children,
  value,
  defaultValue,
  onChange,
  name,
  required,
  disabled,
  placeholder,
  size = 'md',
  className = '',
}) => {
  const parsedOptions = useMemo<SelectOption[]>(() => {
    if (options && options.length > 0) return options;
    return extractOptionsFromChildren(children);
  }, [options, children]);

  const currentVal = value !== undefined ? String(value) : defaultValue !== undefined ? String(defaultValue) : '';

  const handleCustomChange = (nextValue: string) => {
    if (!onChange) return;
    const syntheticEvent = {
      target: { value: nextValue, name: name || '' },
      currentTarget: { value: nextValue, name: name || '' },
    } as unknown as React.ChangeEvent<HTMLSelectElement>;
    onChange(syntheticEvent);
  };

  return (
    <CustomSelect
      label={label}
      value={currentVal}
      onChange={handleCustomChange}
      options={parsedOptions}
      placeholder={placeholder || parsedOptions[0]?.label || 'Select option...'}
      error={error}
      required={required}
      disabled={disabled}
      size={size}
      className={className}
    />
  );
};
