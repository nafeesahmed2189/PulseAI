"use strict";

// Some MySQL-compatible engines (e.g. MariaDB) return JSON columns as strings.
function parseJson(value, fallback) {
  if (typeof value !== "string") return value ?? fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export default (sequelize, DataTypes) => {
  const Project = sequelize.define(
    "Project",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      sourceFiles: {
        type: DataTypes.JSON,
        allowNull: false,
        get() {
          return parseJson(this.getDataValue("sourceFiles"), []);
        },
      },
      messages: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
        get() {
          return parseJson(this.getDataValue("messages"), []);
        },
      },
    },
    {
      tableName: "projects",
      timestamps: true,
    },
  );

  Project.associate = (models) => {
    Project.belongsTo(models.User, {
      foreignKey: "userId",
      onDelete: "CASCADE",
    });
  };

  return Project;
};
